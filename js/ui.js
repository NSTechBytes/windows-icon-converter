/**
 * UI State & View Management
 * Manages Windows Fluent Desktop Utility interface interactions.
 */

export const STANDARD_SIZES = [16, 24, 32, 48, 64, 128, 256];
export const DEFAULT_SIZES = [16, 24, 32, 48, 64, 128, 256];

export class UIController {
  constructor() {
    this.elements = {};
    this.selectedSizes = new Set(DEFAULT_SIZES);
    this.cachedCanvases = new Map(); // size -> canvas
    this.activeNotificationTimeout = null;
  }

  /**
   * Initializes DOM references and bindings.
   */
  init(callbacks) {
    this.callbacks = callbacks;
    this.cacheElements();
    this.bindEvents();
    this.renderSizeOptions();
    this.updateFileInformation(null, null);
    this.renderPreviews(null);
  }

  cacheElements() {
    this.elements = {
      // Top bar
      btnAbout: document.getElementById('btnAbout'),
      btnHelp: document.getElementById('btnHelp'),
      modalAbout: document.getElementById('modalAbout'),
      modalHelp: document.getElementById('modalHelp'),
      btnCloseAbout: document.getElementById('btnCloseAbout'),
      btnCloseHelp: document.getElementById('btnCloseHelp'),
      btnOkAbout: document.getElementById('btnOkAbout'),
      btnOkHelp: document.getElementById('btnOkHelp'),

      // Notifications
      notificationArea: document.getElementById('notificationArea'),

      // Source panel
      dropZone: document.getElementById('dropZone'),
      dropZoneText: document.getElementById('dropZoneText'),
      fileInput: document.getElementById('fileInput'),
      btnBrowse: document.getElementById('btnBrowse'),
      btnLoadSample: document.getElementById('btnLoadSample'),
      sourceEmptyState: document.getElementById('sourceEmptyState'),
      sourceActiveState: document.getElementById('sourceActiveState'),
      sourcePreviewImg: document.getElementById('sourcePreviewImg'),
      sourcePreviewContainer: document.getElementById('sourcePreviewContainer'),
      btnChangeImage: document.getElementById('btnChangeImage'),
      btnRemoveImage: document.getElementById('btnRemoveImage'),

      // Source meta
      srcMetaFilename: document.getElementById('srcMetaFilename'),
      srcMetaFormat: document.getElementById('srcMetaFormat'),
      srcMetaDimensions: document.getElementById('srcMetaDimensions'),
      srcMetaColorDepth: document.getElementById('srcMetaColorDepth'),
      srcMetaTransparency: document.getElementById('srcMetaTransparency'),
      srcMetaFileSize: document.getElementById('srcMetaFileSize'),

      // Dev File Information Section
      devSrcMetaFilename: document.getElementById('devSrcMetaFilename'),
      devSrcMetaFormat: document.getElementById('devSrcMetaFormat'),
      devSrcMetaDimensions: document.getElementById('devSrcMetaDimensions'),
      devSrcMetaColorDepth: document.getElementById('devSrcMetaColorDepth'),
      devSrcMetaTransparency: document.getElementById('devSrcMetaTransparency'),
      devSrcMetaFileSize: document.getElementById('devSrcMetaFileSize'),

      // Settings panel
      sizesContainer: document.getElementById('sizesContainer'),
      btnSelectAllSizes: document.getElementById('btnSelectAllSizes'),
      btnClearSizes: document.getElementById('btnClearSizes'),
      btnPresetStandard: document.getElementById('btnPresetStandard'),
      selectScaling: document.getElementById('selectScaling'),
      selectBackground: document.getElementById('selectBackground'),
      customColorWrapper: document.getElementById('customColorWrapper'),
      inputCustomColor: document.getElementById('inputCustomColor'),
      inputCustomColorText: document.getElementById('inputCustomColorText'),
      toggleSmoothing: document.getElementById('toggleSmoothing'),
      selectEncoding: document.getElementById('selectEncoding'),

      // Preview section
      previewGrid: document.getElementById('previewGrid'),
      previewEmptyState: document.getElementById('previewEmptyState'),
      previewLargeContainer: document.getElementById('previewLargeContainer'),
      previewHeaderActions: document.getElementById('previewHeaderActions'),
      btnHeaderDownloadZip: document.getElementById('btnHeaderDownloadZip'),

      // Conversion toolbar
      statusIndicator: document.getElementById('statusIndicator'),
      statusText: document.getElementById('statusText'),
      statusDetails: document.getElementById('statusDetails'),
      btnConvert: document.getElementById('btnConvert'),
      btnDownload: document.getElementById('btnDownload'),
      btnDownloadZip: document.getElementById('btnDownloadZip'),
      btnConvertAnother: document.getElementById('btnConvertAnother'),

      // Developer Output specs
      outputInfoSection: document.getElementById('outputInfoSection'),
      outMetaFormat: document.getElementById('outMetaFormat'),
      outMetaImagesCount: document.getElementById('outMetaImagesCount'),
      outMetaLargestSize: document.getElementById('outMetaLargestSize'),
      outMetaFileSize: document.getElementById('outMetaFileSize'),
      outMetaEncoding: document.getElementById('outMetaEncoding'),
      outMetaLayersList: document.getElementById('outMetaLayersList')
    };
  }

  bindEvents() {
    const { elements, callbacks } = this;

    // File selection
    elements.btnBrowse.addEventListener('click', (e) => {
      e.stopPropagation();
      elements.fileInput.click();
    });
    if (elements.btnLoadSample) {
      elements.btnLoadSample.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.onLoadSample();
      });
    }
    elements.btnChangeImage.addEventListener('click', () => elements.fileInput.click());
    elements.fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        callbacks.onFileSelected(e.target.files[0]);
      }
    });

    // Remove image
    elements.btnRemoveImage.addEventListener('click', () => {
      callbacks.onRemoveImage();
    });

    // Drag and Drop
    const handleDragOver = (e) => {
      e.preventDefault();
      e.stopPropagation();
      elements.dropZone.classList.add('drag-over');
      elements.dropZoneText.textContent = 'Release to import image';
    };

    const handleDragLeave = (e) => {
      e.preventDefault();
      e.stopPropagation();
      elements.dropZone.classList.remove('drag-over');
      elements.dropZoneText.textContent = 'Drop an image here';
    };

    const handleDrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      elements.dropZone.classList.remove('drag-over');
      elements.dropZoneText.textContent = 'Drop an image here';

      const dt = e.dataTransfer;
      if (dt && dt.files && dt.files.length > 0) {
        callbacks.onFileSelected(dt.files[0]);
      }
    };

    elements.dropZone.addEventListener('dragenter', handleDragOver);
    elements.dropZone.addEventListener('dragover', handleDragOver);
    elements.dropZone.addEventListener('dragleave', handleDragLeave);
    elements.dropZone.addEventListener('drop', handleDrop);

    // Also support dropping anywhere on workspace
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      if (e.target === elements.dropZone || elements.dropZone.contains(e.target)) return;
      e.preventDefault();
      const dt = e.dataTransfer;
      if (dt && dt.files && dt.files.length > 0) {
        callbacks.onFileSelected(dt.files[0]);
      }
    });

    // Size preset controls
    elements.btnSelectAllSizes.addEventListener('click', () => {
      STANDARD_SIZES.forEach(s => this.selectedSizes.add(s));
      this.updateSizeCheckboxes();
      callbacks.onSettingsChanged();
    });

    elements.btnClearSizes.addEventListener('click', () => {
      this.selectedSizes.clear();
      this.updateSizeCheckboxes();
      callbacks.onSettingsChanged();
    });

    if (elements.btnPresetStandard) {
      elements.btnPresetStandard.addEventListener('click', () => {
        this.selectedSizes = new Set([16, 32, 48, 256]);
        this.updateSizeCheckboxes();
        callbacks.onSettingsChanged();
      });
    }

    // Settings dropdowns & inputs
    elements.selectScaling.addEventListener('change', () => callbacks.onSettingsChanged());

    elements.selectBackground.addEventListener('change', () => {
      const isCustom = elements.selectBackground.value === 'custom';
      elements.customColorWrapper.style.display = isCustom ? 'flex' : 'none';
      callbacks.onSettingsChanged();
    });

    elements.inputCustomColor.addEventListener('input', (e) => {
      elements.inputCustomColorText.value = e.target.value.toUpperCase();
      callbacks.onSettingsChanged();
    });

    elements.inputCustomColorText.addEventListener('change', (e) => {
      let val = e.target.value.trim();
      if (!val.startsWith('#')) val = '#' + val;
      if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
        elements.inputCustomColor.value = val;
        callbacks.onSettingsChanged();
      }
    });

    elements.toggleSmoothing.addEventListener('change', () => callbacks.onSettingsChanged());
    if (elements.selectEncoding) {
      elements.selectEncoding.addEventListener('change', () => callbacks.onSettingsChanged());
    }

    // Convert & Download buttons
    elements.btnConvert.addEventListener('click', () => callbacks.onConvert());
    elements.btnDownload.addEventListener('click', () => callbacks.onDownload());
    if (elements.btnDownloadZip) {
      elements.btnDownloadZip.addEventListener('click', () => callbacks.onDownloadZip());
    }
    if (elements.btnHeaderDownloadZip) {
      elements.btnHeaderDownloadZip.addEventListener('click', () => callbacks.onDownloadZip());
    }
    elements.btnConvertAnother.addEventListener('click', () => callbacks.onReset());

    // Modals
    const openModal = (modal) => {
      modal.classList.add('active');
      modal.setAttribute('aria-hidden', 'false');
    };
    const closeModal = (modal) => {
      modal.classList.remove('active');
      modal.setAttribute('aria-hidden', 'true');
    };

    elements.btnAbout.addEventListener('click', () => openModal(elements.modalAbout));
    elements.btnHelp.addEventListener('click', () => openModal(elements.modalHelp));
    elements.btnCloseAbout.addEventListener('click', () => closeModal(elements.modalAbout));
    elements.btnOkAbout.addEventListener('click', () => closeModal(elements.modalAbout));
    elements.btnCloseHelp.addEventListener('click', () => closeModal(elements.modalHelp));
    elements.btnOkHelp.addEventListener('click', () => closeModal(elements.modalHelp));

    [elements.modalAbout, elements.modalHelp].forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(modal);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal(elements.modalAbout);
        closeModal(elements.modalHelp);
      }
    });
  }

  renderSizeOptions() {
    const container = this.elements.sizesContainer;
    container.innerHTML = '';

    STANDARD_SIZES.forEach(size => {
      const label = document.createElement('label');
      label.className = 'size-checkbox-item';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = size;
      checkbox.checked = this.selectedSizes.has(size);

      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          this.selectedSizes.add(size);
        } else {
          this.selectedSizes.delete(size);
        }
        this.callbacks.onSettingsChanged();
      });

      const spanText = document.createElement('span');
      spanText.className = 'size-label-text';
      spanText.textContent = `${size}×${size}`;

      const spanUsage = document.createElement('span');
      spanUsage.className = 'size-usage-hint';
      spanUsage.textContent = this.getSizeHint(size);

      label.appendChild(checkbox);
      label.appendChild(spanText);
      label.appendChild(spanUsage);
      container.appendChild(label);
    });
  }

  getSizeHint(size) {
    switch (size) {
      case 16: return 'Taskbar / Small';
      case 24: return 'Medium Taskbar';
      case 32: return 'Desktop / Shell';
      case 48: return 'Explorer Medium';
      case 64: return 'Explorer Large';
      case 128: return 'High DPI / Tile';
      case 256: return 'Extra Large / Vista+';
      default: return '';
    }
  }

  updateSizeCheckboxes() {
    const checkboxes = this.elements.sizesContainer.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(cb => {
      cb.checked = this.selectedSizes.has(parseInt(cb.value, 10));
    });
  }

  getSettings() {
    return {
      sizes: Array.from(this.selectedSizes).sort((a, b) => a - b),
      scaling: this.elements.selectScaling.value,
      background: this.elements.selectBackground.value,
      customBgColor: this.elements.inputCustomColor.value,
      smoothing: this.elements.toggleSmoothing.checked,
      encoding: this.elements.selectEncoding ? this.elements.selectEncoding.value : 'png',
    };
  }

  setSourceImage(img, metadata, objectUrl) {
    const { elements } = this;
    elements.sourceEmptyState.style.display = 'none';
    elements.sourceActiveState.style.display = 'block';

    elements.sourcePreviewImg.src = objectUrl;
    elements.sourcePreviewImg.alt = metadata.filename;

    this.updateFileInformation(metadata, null);
    this.setStatus('ready', 'Ready', 'Image loaded');
    this.elements.btnConvert.disabled = false;
    this.elements.btnDownload.style.display = 'none';
    if (this.elements.btnDownloadZip) {
      this.elements.btnDownloadZip.style.display = 'inline-flex';
    }
    this.elements.btnConvertAnother.style.display = 'none';
    this.elements.btnConvert.style.display = 'inline-flex';
  }

  clearSourceImage() {
    const { elements } = this;
    elements.fileInput.value = '';
    elements.sourceEmptyState.style.display = 'flex';
    elements.sourceActiveState.style.display = 'none';
    elements.sourcePreviewImg.src = '';

    this.updateFileInformation(null, null);
    this.renderPreviews(null);
    this.setStatus('idle', 'Ready', 'No image selected');
    elements.btnConvert.disabled = true;
    elements.btnConvert.style.display = 'inline-flex';
    elements.btnDownload.style.display = 'none';
    if (elements.btnDownloadZip) {
      elements.btnDownloadZip.style.display = 'none';
    }
    elements.btnConvertAnother.style.display = 'none';
  }

  updateFileInformation(sourceMeta, outputMeta) {
    const { elements } = this;

    const setFields = (prefix, meta) => {
      const filenameEl = elements[`${prefix}Filename`];
      const formatEl = elements[`${prefix}Format`];
      const dimEl = elements[`${prefix}Dimensions`];
      const depthEl = elements[`${prefix}ColorDepth`];
      const transEl = elements[`${prefix}Transparency`];
      const sizeEl = elements[`${prefix}FileSize`];

      if (meta) {
        if (filenameEl) filenameEl.textContent = meta.filename;
        if (formatEl) formatEl.textContent = meta.format;
        if (dimEl) dimEl.textContent = meta.dimensions;
        if (depthEl) depthEl.textContent = meta.colorDepth;
        if (transEl) transEl.textContent = meta.hasTransparency ? 'Yes' : 'No';
        if (sizeEl) sizeEl.textContent = meta.fileSizeFormatted;
      } else {
        if (filenameEl) filenameEl.textContent = '-';
        if (formatEl) formatEl.textContent = '-';
        if (dimEl) dimEl.textContent = '-';
        if (depthEl) depthEl.textContent = '-';
        if (transEl) transEl.textContent = '-';
        if (sizeEl) sizeEl.textContent = '-';
      }
    };

    setFields('srcMeta', sourceMeta);
    setFields('devSrcMeta', sourceMeta);

    if (outputMeta) {
      elements.outputInfoSection.style.display = 'block';
      elements.outMetaFormat.textContent = 'ICO';
      elements.outMetaImagesCount.textContent = `${outputMeta.imageCount}`;
      elements.outMetaLargestSize.textContent = `${outputMeta.largestSize} × ${outputMeta.largestSize}`;
      elements.outMetaFileSize.textContent = outputMeta.fileSizeFormatted;
      if (elements.outMetaEncoding) {
        elements.outMetaEncoding.textContent = outputMeta.encoding === 'dib' ? '32-bit DIB / PNG' : 'PNG Encoded Frames';
      }

      if (elements.outMetaLayersList && outputMeta.entries) {
        elements.outMetaLayersList.innerHTML = '';
        outputMeta.entries.forEach(entry => {
          const row = document.createElement('div');
          row.className = 'layer-item-row';
          row.innerHTML = `
            <span class="layer-item-dim">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="#0078d4">
                <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
              </svg>
              ${entry.width} × ${entry.height}
            </span>
            <span class="layer-item-meta">${entry.bitCount}-bit ${entry.format} · offset ${entry.imageOffset}</span>
          `;
          elements.outMetaLayersList.appendChild(row);
        });
      }
    } else {
      elements.outputInfoSection.style.display = 'none';
      if (elements.outMetaLayersList) {
        elements.outMetaLayersList.innerHTML = '';
      }
    }
  }

  /**
   * Renders the preview boxes for each selected icon frame
   * @param {Map<number, HTMLCanvasElement> | null} frameCanvases
   */
  renderPreviews(frameCanvases) {
    const { elements } = this;
    const grid = elements.previewGrid;
    const largeContainer = elements.previewLargeContainer;

    grid.innerHTML = '';
    largeContainer.innerHTML = '';

    if (!frameCanvases || frameCanvases.size === 0) {
      elements.previewEmptyState.style.display = 'flex';
      grid.style.display = 'none';
      largeContainer.style.display = 'none';
      if (elements.previewHeaderActions) elements.previewHeaderActions.style.display = 'none';
      return;
    }

    elements.previewEmptyState.style.display = 'none';
    grid.style.display = 'flex';
    if (elements.previewHeaderActions) elements.previewHeaderActions.style.display = 'flex';

    const sortedSizes = Array.from(frameCanvases.keys()).sort((a, b) => a - b);
    const has256 = frameCanvases.has(256);

    // If 256 is present, showcase it prominently as requested
    if (has256) {
      largeContainer.style.display = 'flex';
      const canvas256 = frameCanvases.get(256);
      const largeCard = this.createPreviewCard(256, canvas256, true);
      largeContainer.appendChild(largeCard);
    } else {
      largeContainer.style.display = 'none';
    }

    // Other or all sizes in preview row
    sortedSizes.forEach(size => {
      if (has256 && size === 256) return; // already in prominent spot
      const canvas = frameCanvases.get(size);
      const card = this.createPreviewCard(size, canvas, false);
      grid.appendChild(card);
    });
  }

  createPreviewCard(size, canvas, isLarge = false) {
    const card = document.createElement('div');
    card.className = `preview-card ${isLarge ? 'preview-card-large' : ''}`;

    const viewport = document.createElement('div');
    viewport.className = 'preview-viewport checkerboard-bg';

    // To display crisp at 100% pixel scale without browser blur
    const imgEl = document.createElement('img');
    imgEl.src = canvas.toDataURL('image/png');
    imgEl.width = size;
    imgEl.height = size;
    imgEl.className = 'preview-image-node';
    imgEl.title = `${size}×${size} resolution`;

    viewport.appendChild(imgEl);

    const meta = document.createElement('div');
    meta.className = 'preview-label';
    meta.textContent = `${size}×${size}`;

    // Add individual format download buttons
    const actions = document.createElement('div');
    actions.className = 'preview-card-actions';

    const btnIco = document.createElement('button');
    btnIco.type = 'button';
    btnIco.className = 'btn-mini-download btn-mini-primary';
    btnIco.textContent = 'Save .ICO';
    btnIco.title = `Export standalone ${size}×${size} .ico file`;
    btnIco.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.callbacks && this.callbacks.onDownloadSingleIco) {
        this.callbacks.onDownloadSingleIco(size, canvas);
      }
    });

    const btnPng = document.createElement('button');
    btnPng.type = 'button';
    btnPng.className = 'btn-mini-download';
    btnPng.textContent = 'PNG';
    btnPng.title = `Export ${size}×${size} as PNG`;
    btnPng.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.callbacks && this.callbacks.onDownloadSinglePng) {
        this.callbacks.onDownloadSinglePng(size, canvas);
      }
    });

    actions.appendChild(btnIco);
    actions.appendChild(btnPng);

    card.appendChild(viewport);
    card.appendChild(meta);
    card.appendChild(actions);

    return card;
  }

  setStatus(state, text, details = '') {
    const { statusIndicator, statusText, statusDetails } = this.elements;
    statusIndicator.className = `status-dot status-${state}`;
    statusText.textContent = text;
    statusDetails.textContent = details ? ` · ${details}` : '';
  }

  showNotification(message, type = 'error') {
    const container = this.elements.notificationArea;
    container.innerHTML = '';

    const banner = document.createElement('div');
    banner.className = `windows-banner banner-${type}`;

    const icon = document.createElement('div');
    icon.className = 'banner-icon';
    icon.innerHTML = type === 'error'
      ? '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="8" cy="8" r="7" fill="#d83b01"/><text x="8" y="12" font-size="11" font-weight="bold" fill="#fff" text-anchor="middle">!</text></svg>'
      : '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="8" cy="8" r="7" fill="#107c41"/><polyline points="5 8 7 10 11 5" fill="none" stroke="#fff" stroke-width="1.8"/></svg>';

    const content = document.createElement('div');
    content.className = 'banner-content';
    content.textContent = message;

    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = 'banner-close';
    btnClose.innerHTML = '✕';
    btnClose.setAttribute('aria-label', 'Dismiss');
    btnClose.addEventListener('click', () => {
      container.innerHTML = '';
    });

    banner.appendChild(icon);
    banner.appendChild(content);
    banner.appendChild(btnClose);
    container.appendChild(banner);

    if (this.activeNotificationTimeout) {
      clearTimeout(this.activeNotificationTimeout);
    }
    this.activeNotificationTimeout = setTimeout(() => {
      if (container.contains(banner)) {
        banner.remove();
      }
    }, 7000);
  }

  clearNotification() {
    this.elements.notificationArea.innerHTML = '';
  }

  setConverting(isConverting) {
    const { btnConvert, btnDownload, btnConvertAnother } = this.elements;
    if (isConverting) {
      this.setStatus('busy', 'Converting...', 'Generating icon layers');
      btnConvert.disabled = true;
      btnConvert.textContent = 'Converting...';
    } else {
      btnConvert.disabled = false;
      btnConvert.textContent = 'Convert to ICO';
    }
  }

  setConvertedSuccess(outputMeta) {
    const { btnConvert, btnDownload, btnDownloadZip, btnConvertAnother } = this.elements;
    this.setStatus('ready', 'Ready', `Generated ICO (${outputMeta.imageCount} sizes, ${outputMeta.fileSizeFormatted})`);
    btnConvert.style.display = 'none';
    btnDownload.style.display = 'inline-flex';
    if (btnDownloadZip) {
      btnDownloadZip.style.display = 'inline-flex';
    }
    btnConvertAnother.style.display = 'inline-flex';
    this.updateFileInformation(null, outputMeta);
  }
}
