/**
 * Client-side Binary Magic-Byte (File Signature) Validators.
 * Inspects actual leading bytes of uploaded files rather than trusting file extensions.
 */

const readHeaderBytes = async (file, length) => {
  const slice = file.slice(0, length);
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
};

export const verifyImageFileSignature = async (file, maxBytes = 5 * 1024 * 1024) => {
  if (!file) {
    throw new Error('No file selected.');
  }
  if (file.size === 0) {
    throw new Error('Selected image file is empty.');
  }
  if (file.size > maxBytes) {
    throw new Error('Image size must be less than 5MB.');
  }

  const bytes = await readHeaderBytes(file, 12);
  if (bytes.length < 12) {
    throw new Error('Invalid image file: file is too small or corrupted.');
  }

  // JPEG: FF D8 FF
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  // WebP: RIFF (52 49 46 46) + WEBP (57 45 42 50)
  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  if (!isJpeg && !isPng && !isWebp) {
    throw new Error(
      'Invalid image signature (magic-byte check failed). Only genuine JPG, PNG, or WebP images are allowed.'
    );
  }

  return isJpeg ? 'image/jpeg' : isPng ? 'image/png' : 'image/webp';
};

export const verifyExcelFileSignature = async (file, maxBytes = 2 * 1024 * 1024) => {
  if (!file) {
    throw new Error('No file selected.');
  }
  if (file.size === 0) {
    throw new Error('Selected Excel file is empty.');
  }
  if (file.size > maxBytes) {
    throw new Error(`Excel file size must be less than ${Math.round(maxBytes / (1024 * 1024))}MB.`);
  }

  const bytes = await readHeaderBytes(file, 8);
  if (bytes.length < 8) {
    throw new Error('Invalid Excel file: file header is too small.');
  }

  // .xlsx (OOXML ZIP container): 50 4B 03 04 (or 50 4B 05 06)
  const isXlsxZip =
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06));

  // .xls (OLE2 Compound Document): D0 CF 11 E0 A1 B1 1A E1
  const isXlsOle2 =
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 &&
    bytes[5] === 0xb1 &&
    bytes[6] === 0x1a &&
    bytes[7] === 0xe1;

  if (!isXlsxZip && !isXlsOle2) {
    throw new Error(
      'Invalid Excel file signature (magic-byte check failed). Please upload a genuine .xlsx or .xls workbook.'
    );
  }

  return isXlsxZip ? 'xlsx' : 'xls';
};
