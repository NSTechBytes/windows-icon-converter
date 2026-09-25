/**
 * Windows Icon (.ico) Binary Generator
 * 
 * Supports standard Windows ICONDIR and ICONDIRENTRY structures.
 * Supports both PNG-encoded frames (modern standard for Windows Vista, 7, 8, 10, 11)
 * and 32-bit DIB (Device Independent Bitmap with 1-bit AND mask for legacy compatibility).
 */

/**
 * Creates an ICO binary Blob from an array of canvas elements representing icon frames.
 * @param {Array<{size: number, canvas: HTMLCanvasElement, format?: 'png' | 'dib'}>} frames
 * @returns {Promise<{blob: Blob, totalBytes: number, imageCount: number, largestSize: number}>}
 */
export async function generateIco(frames) {
  if (!frames || frames.length === 0) {
    throw new Error('At least one icon resolution must be provided.');
  }

  // Sort frames by size descending (256 down to 16).
  // Placing the largest resolution first is the standard practice for modern Windows ICO files
  // so that image viewers (Photos, browsers, Paint) display the high-res frame by default,
  // while Windows Shell/Taskbar/Explorer still detects all resolution entries.
  const sortedFrames = [...frames].sort((a, b) => b.size - a.size);
  const count = sortedFrames.length;

  // 1. Prepare image binary payloads
  const encodedImages = [];
  for (const frame of sortedFrames) {
    let data;
    const format = frame.format || 'png';

    if (format === 'dib' && frame.size <= 128) {
      data = canvasToDib(frame.canvas);
    } else {
      data = await canvasToPngBytes(frame.canvas);
    }

    encodedImages.push({
      size: frame.size,
      width: frame.size >= 256 ? 0 : frame.size,
      height: frame.size >= 256 ? 0 : frame.size,
      bytes: data,
      byteLength: data.byteLength,
    });
  }

  // 2. Calculate sizes & offsets
  // ICONDIR header: 6 bytes
  // ICONDIRENTRY: 16 bytes each
  const headerSize = 6;
  const dirSize = 16 * count;
  let currentOffset = headerSize + dirSize;

  const totalFileSize = currentOffset + encodedImages.reduce((acc, img) => acc + img.byteLength, 0);
  const buffer = new ArrayBuffer(totalFileSize);
  const view = new DataView(buffer);
  const uint8 = new Uint8Array(buffer);

  // 3. Write ICONDIR Header
  // WORD idReserved (0x0000)
  view.setUint16(0, 0, true);
  // WORD idType (1 for ICO, 2 for CUR)
  view.setUint16(2, 1, true);
  // WORD idCount (number of images)
  view.setUint16(4, count, true);

  // 4. Write ICONDIRENTRY array
  for (let i = 0; i < count; i++) {
    const entryOffset = headerSize + i * 16;
    const img = encodedImages[i];

    // BYTE bWidth (0 for 256)
    view.setUint8(entryOffset + 0, img.width);
    // BYTE bHeight (0 for 256)
    view.setUint8(entryOffset + 1, img.height);
    // BYTE bColorCount (0 if >= 8bpp)
    view.setUint8(entryOffset + 2, 0);
    // BYTE bReserved (0)
    view.setUint8(entryOffset + 3, 0);
    // WORD wPlanes (color planes, 1)
    view.setUint16(entryOffset + 4, 1, true);
    // WORD wBitCount (bits per pixel, 32-bit RGBA)
    view.setUint16(entryOffset + 6, 32, true);
    // DWORD dwBytesInRes (size of image data)
    view.setUint32(entryOffset + 8, img.byteLength, true);
    // DWORD dwImageOffset (offset from start of file)
    view.setUint32(entryOffset + 12, currentOffset, true);

    // 5. Copy image payload into buffer
    uint8.set(img.bytes, currentOffset);
    currentOffset += img.byteLength;
  }

  const blob = new Blob([buffer], { type: 'image/x-icon' });
  const largestSize = Math.max(...sortedFrames.map(f => f.size));
  const verifiedEntries = inspectIco(buffer);

  return {
    blob,
    buffer,
    totalBytes: totalFileSize,
    imageCount: count,
    largestSize,
    entries: verifiedEntries,
  };
}

/**
 * Inspects an ICO ArrayBuffer to parse and verify all embedded resolution entries.
 * @param {ArrayBuffer} buffer
 * @returns {Array<{index: number, size: number, width: number, height: number, planes: number, bitCount: number, bytesInRes: number, offset: number, format: string}>}
 */
export function inspectIco(buffer) {
  const view = new DataView(buffer);
  const reserved = view.getUint16(0, true);
  const type = view.getUint16(2, true);
  const count = view.getUint16(4, true);

  if (reserved !== 0 || (type !== 1 && type !== 2)) {
    throw new Error('Not a valid Windows ICO file.');
  }

  const entries = [];
  const bytes = new Uint8Array(buffer);

  for (let i = 0; i < count; i++) {
    const entryOffset = 6 + i * 16;
    const rawW = view.getUint8(entryOffset + 0);
    const rawH = view.getUint8(entryOffset + 1);
    const width = rawW === 0 ? 256 : rawW;
    const height = rawH === 0 ? 256 : rawH;
    const planes = view.getUint16(entryOffset + 4, true);
    const bitCount = view.getUint16(entryOffset + 6, true);
    const bytesInRes = view.getUint32(entryOffset + 8, true);
    const imageOffset = view.getUint32(entryOffset + 12, true);

    // Check PNG signature at imageOffset (89 50 4E 47)
    let format = '32-bit DIB';
    if (
      bytes[imageOffset] === 0x89 &&
      bytes[imageOffset + 1] === 0x50 &&
      bytes[imageOffset + 2] === 0x4E &&
      bytes[imageOffset + 3] === 0x47
    ) {
      format = 'PNG Frame';
    }

    entries.push({
      index: i + 1,
      size: width,
      width,
      height,
      planes,
      bitCount: bitCount || 32,
      bytesInRes,
      imageOffset,
      format,
    });
  }

  return entries;
}

/**
 * Converts a canvas to PNG bytes (Uint8Array)
 * @param {HTMLCanvasElement} canvas 
 * @returns {Promise<Uint8Array>}
 */
function canvasToPngBytes(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) {
        reject(new Error('Failed to encode canvas frame to PNG.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        resolve(new Uint8Array(reader.result));
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    }, 'image/png');
  });
}

/**
 * Converts canvas image data to 32-bit BMP DIB payload (BITMAPINFOHEADER + BGRA pixels + 1-bit AND mask)
 * According to Microsoft Windows ICO format specification.
 * @param {HTMLCanvasElement} canvas
 * @returns {Uint8Array}
 */
function canvasToDib(canvas) {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const imageData = ctx.getImageData(0, 0, width, height);
  const rgba = imageData.data;

  // BITMAPINFOHEADER is 40 bytes
  const headerSize = 40;
  // XOR mask: 4 bytes per pixel (BGRA)
  const xorSize = width * height * 4;
  // AND mask: 1 bit per pixel, each row padded to 32-bit (4 bytes) boundary
  const andRowBytes = Math.ceil(width / 32) * 4;
  const andSize = andRowBytes * height;

  const totalSize = headerSize + xorSize + andSize;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // BITMAPINFOHEADER
  view.setUint32(0, 40, true);              // biSize
  view.setInt32(4, width, true);             // biWidth
  view.setInt32(8, height * 2, true);        // biHeight (doubled for ICO: XOR + AND masks)
  view.setUint16(12, 1, true);               // biPlanes
  view.setUint16(14, 32, true);              // biBitCount (32-bit BGRA)
  view.setUint32(16, 0, true);               // biCompression (0 = BI_RGB)
  view.setUint32(20, xorSize + andSize, true); // biSizeImage
  view.setInt32(24, 0, true);                // biXPelsPerMeter
  view.setInt32(28, 0, true);                // biYPelsPerMeter
  view.setUint32(32, 0, true);               // biClrUsed
  view.setUint32(36, 0, true);               // biClrImportant

  // Write XOR mask (BGRA, bottom-up)
  let xorOffset = headerSize;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const srcIndex = (y * width + x) * 4;
      const r = rgba[srcIndex];
      const g = rgba[srcIndex + 1];
      const b = rgba[srcIndex + 2];
      const a = rgba[srcIndex + 3];

      bytes[xorOffset++] = b; // Blue
      bytes[xorOffset++] = g; // Green
      bytes[xorOffset++] = r; // Red
      bytes[xorOffset++] = a; // Alpha
    }
  }

  // Write AND mask (1 bit per pixel, bottom-up, 1 = transparent, 0 = opaque)
  let andOffset = headerSize + xorSize;
  // Clear AND mask to zeroes initially
  for (let i = andOffset; i < totalSize; i++) {
    bytes[i] = 0;
  }

  for (let y = height - 1; y >= 0; y--) {
    const rowStart = andOffset + (height - 1 - y) * andRowBytes;
    for (let x = 0; x < width; x++) {
      const srcIndex = (y * width + x) * 4;
      const a = rgba[srcIndex + 3];
      if (a === 0) {
        // Pixel is transparent, set bit to 1
        const byteIndex = rowStart + Math.floor(x / 8);
        const bitIndex = 7 - (x % 8);
        bytes[byteIndex] |= (1 << bitIndex);
      }
    }
  }

  return bytes;
}
