/**
 * Image Decoding, Processing, Resizing, and Metadata Analysis
 */

export const SUPPORTED_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'svg'];
export const SUPPORTED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/bmp',
  'image/svg+xml',
  'image/x-ms-bmp'
];

/**
 * Validates if the file is an acceptable image type.
 * @param {File} file
 * @returns {boolean}
 */
export function isSupportedFile(file) {
  if (!file) return false;
  if (SUPPORTED_MIME_TYPES.includes(file.type.toLowerCase())) return true;
  const nameParts = file.name.split('.');
  if (nameParts.length > 1) {
    const ext = nameParts.pop().toLowerCase();
    return SUPPORTED_EXTENSIONS.includes(ext);
  }
  return false;
}

/**
 * Formats byte size into human readable string (KB / MB)
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const val = parseFloat((bytes / Math.pow(k, i)).toFixed(1));
  return `${val} ${sizes[i]}`;
}

/**
 * Loads and decodes an image file into an HTMLImageElement and analyzes metadata.
 * @param {File} file
 * @returns {Promise<{img: HTMLImageElement, metadata: object, objectUrl: string}>}
 */
export function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!isSupportedFile(file)) {
      reject(new Error('This file format is not supported. Please select a PNG, JPG, WEBP, BMP, or SVG image.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const metadata = analyzeImage(img, file);
        resolve({ img, metadata, objectUrl });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('The selected file could not be decoded as an image.'));
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('The selected file could not be decoded as an image.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Analyzes dimensions, color depth, transparency, and format of the image.
 * @param {HTMLImageElement} img
 * @param {File} file
 * @returns {object}
 */
export function analyzeImage(img, file) {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  if (!width || !height) {
    throw new Error('Invalid image dimensions.');
  }

  // Format detection
  let format = 'UNKNOWN';
  const nameParts = file.name.split('.');
  if (nameParts.length > 1) {
    format = nameParts.pop().toUpperCase();
  } else if (file.type) {
    format = file.type.replace('image/', '').replace('+xml', '').toUpperCase();
  }

  // Detect transparency by sampling offscreen canvas
  let hasTransparency = false;
  let colorDepth = '24-bit RGB';

  try {
    const sampleWidth = Math.min(width, 256);
    const sampleHeight = Math.min(height, 256);
    const canvas = document.createElement('canvas');
    canvas.width = sampleWidth;
    canvas.height = sampleHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    // Draw without smoothing to preserve exact alpha boundaries
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, sampleWidth, sampleHeight);
    
    const imageData = ctx.getImageData(0, 0, sampleWidth, sampleHeight);
    const data = imageData.data;
    
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) {
        hasTransparency = true;
        colorDepth = '32-bit RGBA';
        break;
      }
    }
  } catch (e) {
    // If CORS or tainted canvas, default based on format
    if (format === 'PNG' || format === 'WEBP' || format === 'SVG') {
      hasTransparency = true;
      colorDepth = '32-bit RGBA';
    }
  }

  return {
    filename: file.name,
    format,
    fileSize: file.size,
    fileSizeFormatted: formatBytes(file.size),
    width,
    height,
    dimensions: `${width} × ${height}`,
    hasTransparency,
    transparencyText: hasTransparency ? 'Yes (Alpha channel)' : 'No (Opaque)',
    colorDepth,
  };
}

/**
 * Renders the source image onto a canvas of exact square dimensions `size × size`,
 * respecting scaling mode, background setting, and smoothing.
 * 
 * @param {HTMLImageElement} img
 * @param {number} targetSize (e.g. 16, 24, 32, 48, 64, 128, 256)
 * @param {object} options { scaling: 'contain'|'cover'|'crop', background: 'transparent'|'white'|'custom', customBgColor: string, smoothing: boolean }
 * @returns {HTMLCanvasElement}
 */
export function renderIconFrame(img, targetSize, options = {}) {
  const {
    scaling = 'contain',
    background = 'transparent',
    customBgColor = '#ffffff',
    smoothing = true
  } = options;

  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d', { alpha: true });

  // 1. Fill Background
  if (background === 'white') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetSize, targetSize);
  } else if (background === 'custom' && customBgColor) {
    ctx.fillStyle = customBgColor;
    ctx.fillRect(0, 0, targetSize, targetSize);
  } else {
    // Transparent: clearRect is default
    ctx.clearRect(0, 0, targetSize, targetSize);
  }

  // 2. Configure Smoothing Quality
  ctx.imageSmoothingEnabled = smoothing;
  if (smoothing) {
    ctx.imageSmoothingQuality = 'high';
  }

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  // 3. Compute Source and Destination Rectangles
  let drawX = 0;
  let drawY = 0;
  let drawW = targetSize;
  let drawH = targetSize;

  if (scaling === 'contain') {
    // Fit entire image inside targetSize square with aspect ratio preserved
    const scale = Math.min(targetSize / srcW, targetSize / srcH);
    drawW = Math.round(srcW * scale);
    drawH = Math.round(srcH * scale);
    drawX = Math.round((targetSize - drawW) / 2);
    drawY = Math.round((targetSize - drawH) / 2);

    drawScaledImage(ctx, img, 0, 0, srcW, srcH, drawX, drawY, drawW, drawH, smoothing);

  } else if (scaling === 'cover') {
    // Fill the square, center cropped
    const scale = Math.max(targetSize / srcW, targetSize / srcH);
    const cropW = Math.round(targetSize / scale);
    const cropH = Math.round(targetSize / scale);
    const cropX = Math.round((srcW - cropW) / 2);
    const cropY = Math.round((srcH - cropH) / 2);

    drawScaledImage(ctx, img, cropX, cropY, cropW, cropH, 0, 0, targetSize, targetSize, smoothing);

  } else if (scaling === 'crop') {
    // Center crop at 1:1 original scale if source is bigger, or centered
    const minDim = Math.min(srcW, srcH);
    const cropX = Math.round((srcW - minDim) / 2);
    const cropY = Math.round((srcH - minDim) / 2);

    drawScaledImage(ctx, img, cropX, cropY, minDim, minDim, 0, 0, targetSize, targetSize, smoothing);
  }

  return canvas;
}

/**
 * Draws image with multi-step downsampling for extreme scale-downs (e.g. 1024 -> 16)
 * to avoid canvas aliasing and ringing.
 */
function drawScaledImage(ctx, img, sx, sy, sw, sh, dx, dy, dw, dh, smoothing) {
  if (!smoothing || sw <= dw * 2 || sh <= dh * 2) {
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    return;
  }

  // Multi-step halving for high quality downscaling
  let curCanvas = document.createElement('canvas');
  curCanvas.width = sw;
  curCanvas.height = sh;
  let curCtx = curCanvas.getContext('2d');
  curCtx.imageSmoothingEnabled = true;
  curCtx.imageSmoothingQuality = 'high';
  curCtx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  let curW = sw;
  let curH = sh;

  while (curW > dw * 2 && curH > dh * 2) {
    const nextW = Math.max(Math.floor(curW / 2), dw);
    const nextH = Math.max(Math.floor(curH / 2), dh);
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = nextW;
    nextCanvas.height = nextH;
    const nextCtx = nextCanvas.getContext('2d');
    nextCtx.imageSmoothingEnabled = true;
    nextCtx.imageSmoothingQuality = 'high';
    nextCtx.drawImage(curCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);

    curCanvas = nextCanvas;
    curCtx = nextCtx;
    curW = nextW;
    curH = nextH;
  }

  ctx.drawImage(curCanvas, 0, 0, curW, curH, dx, dy, dw, dh);
}
