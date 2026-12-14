import { verifyImageFileSignature } from './fileValidation';

/**
 * Verifies magic bytes first, then compresses and resizes an uploaded image
 * into a lightweight WebP/JPEG data URL (~20-40KB).
 */
export const compressImageFile = async (file, { maxSize = 480, quality = 0.82 } = {}) => {
  await verifyImageFileSignature(file);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Corrupted or invalid image file.'));
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxSize || height > maxSize) {
            if (width >= height) {
              height = Math.round((height * maxSize) / width);
              width = maxSize;
            } else {
              width = Math.round((width * maxSize) / height);
              height = maxSize;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // Prefer WebP for best size/quality ratio, fallback to JPEG
          const webpData = canvas.toDataURL('image/webp', quality);
          if (webpData.startsWith('data:image/webp')) {
            resolve(webpData);
          } else {
            resolve(canvas.toDataURL('image/jpeg', quality));
          }
        } catch {
          reject(new Error('Failed to process image file.'));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
};
