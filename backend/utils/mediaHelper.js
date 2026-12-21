import sharp from 'sharp';
import {
  isCloudinaryConfigured,
  isCloudinaryAssetUrl,
  uploadBufferToCloudinary,
} from './cloudinary.js';
import { logger } from './logger.js';

/**
 * Media URL & Binary Magic-Byte Validation Helper.
 * Enforces real JPEG, PNG, and WebP file signatures up to 2MB and re-encodes
 * uploaded avatars to 256x256 WebP with sharp to strip metadata and polyglots.
 */

export const MEDIA_PROXY_MARKER = '__MEDIA_PROXY__';
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB incoming upload cap
export const MAX_STORED_AVATAR_BYTES = 100 * 1024; // 100KB post-compression cap for Render 512MB RAM safety

export const MEDIA_FIELD_PROJECTION = {
  $cond: [
    {
      $eq: [
        { $substrCP: [{ $ifNull: ['$profilePicUrl', ''] }, 0, 11] },
        'data:image/',
      ],
    },
    MEDIA_PROXY_MARKER,
    { $ifNull: ['$profilePicUrl', ''] },
  ],
};

/**
 * Inspect actual leading binary magic bytes of a Buffer.
 * Returns 'image/jpeg' | 'image/png' | 'image/webp' | null.
 */
export const detectImageSignature = (buf) => {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
};

export const parseDataUrlImage = (dataUrl) => {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;

  const cleanBase64 = match[1].replace(/\s+/g, '');
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) return null;

  const detectedMime = detectImageSignature(buffer);
  if (!detectedMime) return null;

  return {
    contentType: detectedMime,
    buffer,
  };
};

/**
 * Validates profilePicUrl synchronously:
 * Accepts ONLY:
 *  - undefined (unchanged)
 *  - '' (clear photo)
 *  - Magic-byte verified JPEG/PNG/WebP data URL up to 2MB
 * Rejects arbitrary http(s):// URLs, /api/media paths, SVG, and oversized payloads.
 */
export const validateImageUploadValue = (value) => {
  if (value === undefined) {
    return { valid: true, omit: true };
  }
  if (value === null || value === '') {
    return { valid: true, omit: false, normalizedEmpty: true };
  }
  if (typeof value !== 'string') {
    return { valid: false, message: 'Invalid image payload format.' };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: true, omit: false, normalizedEmpty: true };
  }
  if (!trimmed.startsWith('data:image/')) {
    return {
      valid: false,
      message: 'External image URLs are not allowed. Upload a JPG, PNG, or WebP file.',
    };
  }
  if (/^data:image\/svg/i.test(trimmed)) {
    return { valid: false, message: 'SVG images are blocked for security reasons. Use JPG, PNG, or WebP.' };
  }

  const parsed = parseDataUrlImage(trimmed);
  if (!parsed) {
    return {
      valid: false,
      message: 'Invalid image file signature or size exceeded. Only genuine JPG, PNG, or WebP files up to 2MB are allowed.',
    };
  }

  return { valid: true, omit: false, detectedMime: parsed.contentType, buffer: parsed.buffer };
};

/**
 * Validates and re-encodes an uploaded image data URL into a clean 256x256 WebP
 * using sharp, stripping EXIF metadata and polyglot trailing payloads.
 */
export const processUploadedAvatar = async (value) => {
  const check = validateImageUploadValue(value);
  if (!check.valid) return check;
  if (check.omit) return { valid: true, omit: true };
  if (check.normalizedEmpty) return { valid: true, omit: false, dataUrl: '' };

  try {
    let cleanBuffer = await sharp(check.buffer, { limitInputPixels: 25_000_000 })
      .rotate()
      .resize(256, 256, { fit: 'cover' })
      .webp({ quality: 78 })
      .toBuffer();

    if (cleanBuffer.length > MAX_STORED_AVATAR_BYTES) {
      cleanBuffer = await sharp(check.buffer, { limitInputPixels: 25_000_000 })
        .rotate()
        .resize(200, 200, { fit: 'cover' })
        .webp({ quality: 55 })
        .toBuffer();
    }

    if (cleanBuffer.length > MAX_STORED_AVATAR_BYTES) {
      return {
        valid: false,
        message: 'Compressed avatar exceeds 100KB limit. Please upload a simpler image.',
      };
    }

    return {
      valid: true,
      omit: false,
      buffer: cleanBuffer,
      dataUrl: `data:image/webp;base64,${cleanBuffer.toString('base64')}`,
    };
  } catch {
    return {
      valid: false,
      message: 'Uploaded image could not be decoded safely. Please choose a valid JPG, PNG, or WebP file.',
    };
  }
};

/**
 * Validates and sanitizes an uploaded image via sharp, then uploads it to Cloudinary
 * (when configured) so Render Free RAM and MongoDB do not store base64 blobs.
 * Falls back to WebP data URL only when Cloudinary env vars are unset (e.g. unit tests).
 */
export const storeAvatarMedia = async (value, { folder, publicId }) => {
  const processed = await processUploadedAvatar(value);
  if (!processed.valid || processed.omit) {
    return processed;
  }
  if (!processed.dataUrl) {
    return { valid: true, omit: false, url: '', publicId: '' };
  }

  if (!isCloudinaryConfigured()) {
    return { valid: true, omit: false, url: processed.dataUrl, publicId: '' };
  }

  try {
    const uploaded = await uploadBufferToCloudinary(processed.buffer, {
      folder,
      publicId,
      contentType: 'image/webp',
    });
    return {
      valid: true,
      omit: false,
      url: uploaded.secureUrl,
      publicId: uploaded.publicId,
    };
  } catch (err) {
    logger.warn({ errMsg: err?.message, folder, publicId }, 'cloudinary_avatar_store_failed');
    return {
      valid: false,
      statusCode: 502,
      message: 'Failed to store photo in cloud storage. Please try again.',
    };
  }
};

export const resolveMediaUrl = (req, type, id, rawUrl, updatedAt = null) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (isCloudinaryAssetUrl(rawUrl)) return rawUrl.trim();
  if (rawUrl !== MEDIA_PROXY_MARKER && !rawUrl.startsWith('data:image/')) return '';

  const version = updatedAt ? new Date(updatedAt).getTime() : '';
  const query = version ? `?v=${version}` : '';
  if (process.env.SAME_ORIGIN_PROXY === 'true') {
    return `/api/media/${type}/${id}${query}`;
  }

  const host = req?.get?.('host');
  if (!host) return `/api/media/${type}/${id}${query}`;

  const protocol = req.protocol || 'http';
  return `${protocol}://${host}/api/media/${type}/${id}${query}`;
};
