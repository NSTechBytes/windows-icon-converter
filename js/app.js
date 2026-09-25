/**
 * Main Application Orchestrator
 * Connects UI, Image Processor, and ICO Binary Generator.
 */

import { UIController } from './ui.js';
import { loadImageFile, isSupportedFile, renderIconFrame, formatBytes } from './image.js';
import { generateIco } from './ico.js';
import JSZip from 'jszip';

class IconConverterApp {
  constructor() {
    this.ui = new UIController();
    this.state = {
      file: null,
      img: null,
      objectUrl: null,
      metadata: null,
      frameCanvases: new Map(), // size -> HTMLCanvasElement
      icoBlob: null,
      icoFilename: 'icon.ico',
      outputMeta: null,
    };
  }

  init() {
    this.ui.init({
      onFileSelected: (file) => this.handleFileSelected(file),
      onLoadSample: () => this.handleLoadSample(),
      onRemoveImage: () => this.handleRemoveImage(),
      onSettingsChanged: () => this.handleSettingsChanged(),
      onConvert: () => this.handleConvert(),
      onDownload: () => this.handleDownload(),
      onDownloadZip: () => this.handleDownloadZip(),
      onDownloadSingleIco: (size, canvas) => this.handleDownloadSingleIco(size, canvas),
      onDownloadSinglePng: (size, canvas) => this.handleDownloadSinglePng(size, canvas),
      onReset: () => this.handleReset(),
    });

    // Provide a sample icon or ready state
    this.ui.setStatus('idle', 'Ready', 'Select or drop an image');
  }

  handleLoadSample() {
    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
      <defs>
        <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0078d4"/>
          <stop offset="100%" stop-color="#005a9e"/>
        </linearGradient>
      </defs>
      <rect x="24" y="24" width="464" height="464" rx="88" fill="url(#bgGrad)"/>
      <rect x="96" y="96" width="144" height="144" rx="20" fill="#ffffff" fill-opacity="0.95"/>
      <rect x="272" y="96" width="144" height="144" rx="20" fill="#ffffff" fill-opacity="0.95"/>
      <rect x="96" y="272" width="144" height="144" rx="20" fill="#ffffff" fill-opacity="0.95"/>
      <rect x="272" y="272" width="144" height="144" rx="20" fill="#ffffff" fill-opacity="0.95"/>
      <circle cx="256" cy="256" r="48" fill="#003e6b"/>
      <polygon points="256,224 266,248 292,252 272,270 278,296 256,282 234,296 240,270 220,252 246,248" fill="#ffffff"/>
    </svg>`;
    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    const file = new File([blob], 'fluent-app-sample.svg', { type: 'image/svg+xml' });
    this.handleFileSelected(file);
  }

  async handleFileSelected(file) {
    if (!file) return;

    if (!isSupportedFile(file)) {
      this.ui.showNotification(
        'This file format is not supported. Please select a PNG, JPG, WEBP, BMP, or SVG image.',
        'error'
      );
      return;
    }

    this.ui.clearNotification();
    this.ui.setStatus('busy', 'Loading image...');

    try {
      if (this.state.objectUrl) {
        URL.revokeObjectURL(this.state.objectUrl);
      }

      const { img, metadata, objectUrl } = await loadImageFile(file);
      this.state.file = file;
      this.state.img = img;
      this.state.metadata = metadata;
      this.state.objectUrl = objectUrl;

      // Prepare target ico filename
      const baseName = file.name.substring(0, file.name.lastIndexOf('.')) || 'app-icon';
      this.state.icoFilename = `${baseName}.ico`;

      this.ui.setSourceImage(img, metadata, objectUrl);
      this.refreshPreviews();
    } catch (err) {
      this.ui.showNotification(err.message || 'The selected file could not be decoded as an image.', 'error');
      this.ui.clearSourceImage();
    }
  }

  handleRemoveImage() {
    if (this.state.objectUrl) {
      URL.revokeObjectURL(this.state.objectUrl);
    }
    this.state.file = null;
    this.state.img = null;
    this.state.objectUrl = null;
    this.state.metadata = null;
    this.state.frameCanvases.clear();
    this.state.icoBlob = null;
    this.state.outputMeta = null;

    this.ui.clearSourceImage();
    this.ui.clearNotification();
  }

  handleSettingsChanged() {
    const settings = this.ui.getSettings();
    if (settings.sizes.length === 0) {
      this.ui.showNotification('Select at least one icon size before converting.', 'error');
    } else {
      this.ui.clearNotification();
    }

    if (this.state.img) {
      this.refreshPreviews();
    }
  }

  refreshPreviews() {
    if (!this.state.img) {
      this.ui.renderPreviews(null);
      return;
    }

    const settings = this.ui.getSettings();
    this.state.frameCanvases.clear();

    settings.sizes.forEach(size => {
      const canvas = renderIconFrame(this.state.img, size, {
        scaling: settings.scaling,
        background: settings.background,
        customBgColor: settings.customBgColor,
        smoothing: settings.smoothing,
      });
      this.state.frameCanvases.set(size, canvas);
    });

    this.ui.renderPreviews(this.state.frameCanvases);
  }

  async handleConvert() {
    const { img } = this.state;
    if (!img) {
      this.ui.showNotification('Please select a source image first.', 'error');
      return;
    }

    const settings = this.ui.getSettings();
    if (!settings.sizes || settings.sizes.length === 0) {
      this.ui.showNotification('Select at least one icon size before converting.', 'error');
      return;
    }

    this.ui.clearNotification();
    this.ui.setConverting(true);

    try {
      // Re-render frames with current settings
      this.refreshPreviews();

      const frames = [];
      for (const [size, canvas] of this.state.frameCanvases.entries()) {
        frames.push({
          size,
          canvas,
          format: settings.encoding === 'dib' ? 'dib' : 'png',
        });
      }

      // Generate binary Windows ICO
      const result = await generateIco(frames);
      this.state.icoBlob = result.blob;

      const outputMeta = {
        format: 'ICO',
        imageCount: result.imageCount,
        largestSize: result.largestSize,
        fileSizeFormatted: formatBytes(result.totalBytes),
        totalBytes: result.totalBytes,
        encoding: settings.encoding,
        entries: result.entries,
      };
      this.state.outputMeta = outputMeta;

      this.ui.setConverting(false);
      this.ui.setConvertedSuccess(outputMeta);

      // Re-sync file information table
      this.ui.updateFileInformation(this.state.metadata, outputMeta);
    } catch (err) {
      this.ui.setConverting(false);
      this.ui.showNotification(`Conversion failed: ${err.message}`, 'error');
    }
  }

  async handleDownloadSingleIco(size, canvas) {
    if (!canvas) return;
    const baseName = this.state.file ? this.state.file.name.substring(0, this.state.file.name.lastIndexOf('.')) : 'icon';
    const settings = this.ui.getSettings();

    try {
      this.ui.setStatus('busy', `Exporting ${size}×${size} .ico...`);
      const result = await generateIco([{
        size,
        canvas,
        format: settings.encoding === 'dib' ? 'dib' : 'png',
      }]);

      const downloadUrl = URL.createObjectURL(result.blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `${baseName}-${size}x${size}.ico`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      this.ui.setStatus('ready', 'Ready', `Downloaded ${size}×${size} .ico`);
    } catch (err) {
      this.ui.showNotification(`Failed to export single ICO: ${err.message}`, 'error');
    }
  }

  handleDownloadSinglePng(size, canvas) {
    if (!canvas) return;
    const baseName = this.state.file ? this.state.file.name.substring(0, this.state.file.name.lastIndexOf('.')) : 'icon';
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}-${size}x${size}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.ui.setStatus('ready', 'Ready', `Downloaded ${size}×${size} PNG`);
    }, 'image/png');
  }

  async handleDownloadZip() {
    if (!this.state.frameCanvases || this.state.frameCanvases.size === 0) {
      this.ui.showNotification('Please convert or select icon sizes first.', 'error');
      return;
    }

    const baseName = this.state.file ? this.state.file.name.substring(0, this.state.file.name.lastIndexOf('.')) : 'icon';
    const settings = this.ui.getSettings();

    this.ui.setStatus('busy', 'Packaging ZIP archive...');

    try {
      const zip = new JSZip();

      // 1. If multi-res ICO has not been built yet, build it now
      let bundledIcoBlob = this.state.icoBlob;
      if (!bundledIcoBlob) {
        const frames = [];
        for (const [size, canvas] of this.state.frameCanvases.entries()) {
          frames.push({
            size,
            canvas,
            format: settings.encoding === 'dib' ? 'dib' : 'png',
          });
        }
        const res = await generateIco(frames);
        bundledIcoBlob = res.blob;
        this.state.icoBlob = res.blob;
      }

      // Root: Multi-resolution Windows ICO container
      zip.file(`${baseName}.ico`, bundledIcoBlob);

      // Folder: Standalone single-resolution .ico files
      const icoFolder = zip.folder('ico');
      for (const [size, canvas] of this.state.frameCanvases.entries()) {
        const singleResult = await generateIco([{
          size,
          canvas,
          format: settings.encoding === 'dib' ? 'dib' : 'png',
        }]);
        icoFolder.file(`${baseName}-${size}x${size}.ico`, singleResult.blob);
      }

      // Folder: Standalone PNG files
      const pngFolder = zip.folder('png');
      for (const [size, canvas] of this.state.frameCanvases.entries()) {
        const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (pngBlob) {
          pngFolder.file(`${baseName}-${size}x${size}.png`, pngBlob);
        }
      }

      // Manifest & Windows Developer Guide
      const sizesList = Array.from(this.state.frameCanvases.keys()).sort((a, b) => b - a);
      const readmeContent = [
        `====================================================================`,
        ` Windows Icon Package: ${baseName}`,
        ` Generated: ${new Date().toISOString()}`,
        `====================================================================`,
        ``,
        `FILES INCLUDED:`,
        `  1. ${baseName}.ico`,
        `     - The complete multi-resolution container file containing all`,
        `       embedded resolutions (${sizesList.map(s => `${s}x${s}`).join(', ')}).`,
        `     - Use this single file as your Windows application or installer icon.`,
        ``,
        `  2. ico/ (Individual Standalone .ICO files):`,
        ...sizesList.map(s => `     - ${baseName}-${s}x${s}.ico`),
        ``,
        `  3. png/ (Individual Standalone PNG files):`,
        ...sizesList.map(s => `     - ${baseName}-${s}x${s}.png`),
        ``,
        `WINDOWS ICON RESOLUTION REFERENCE:`,
        `  - 16x16: Taskbar small icons, title bars, context menus, list views`,
        `  - 24x24: Medium taskbars & 125% DPI display scaling`,
        `  - 32x32: Desktop shortcuts, Explorer Details view, 100% DPI standard`,
        `  - 48x48: Explorer Tiles view, Control Panel`,
        `  - 64x64: Explorer Large icons, High-DPI 200% displays`,
        `  - 128x128: Windows Start Menu tiles, High-DPI 4K displays`,
        `  - 256x256: Explorer Extra Large icons (Vista through Windows 11)`,
        ``,
        `EMBEDDING GUIDE:`,
        `  - Visual Studio C# (.csproj): <ApplicationIcon>${baseName}.ico</ApplicationIcon>`,
        `  - Visual Studio C++ (.rc): IDI_APP_ICON ICON "${baseName}.ico"`,
        `  - Electron Forge / Builder: set icon: "path/to/${baseName}.ico"`,
        `  - Tauri: place into src-tauri/icons/icon.ico`,
        `  - Inno Setup: SetupIconFile=${baseName}.ico`,
        `  - PyInstaller: pyinstaller --icon=${baseName}.ico main.py`,
        `====================================================================`,
      ].join('\r\n');

      zip.file('README.txt', readmeContent);

      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      const downloadUrl = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `${baseName}-icons.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      this.ui.setStatus('ready', 'Ready', `Downloaded ZIP (${formatBytes(zipBlob.size)})`);
    } catch (err) {
      this.ui.setStatus('ready', 'Ready');
      this.ui.showNotification(`Failed to generate ZIP archive: ${err.message}`, 'error');
    }
  }

  handleDownload() {
    if (!this.state.icoBlob) {
      this.ui.showNotification('No converted icon available for download. Please click Convert first.', 'error');
      return;
    }

    const downloadUrl = URL.createObjectURL(this.state.icoBlob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = this.state.icoFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
      URL.revokeObjectURL(downloadUrl);
    }, 1000);
  }

  handleReset() {
    this.handleRemoveImage();
    this.ui.elements.fileInput.click();
  }
}

// Bootstrap once DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const app = new IconConverterApp();
  app.init();
});
