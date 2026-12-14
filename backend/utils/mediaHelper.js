/**
 * Media URL & Binary Magic-Byte Validation Helper.
 * Enforces real JPEG, PNG, and WebP file signatures to block spoofed files and SVG XSS.
 */

export const MEDIA_PROXY_MARKER = '__MEDIA_PROXY__';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB decoded binary limit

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

export const isOwnMediaUrl = (value) =>
  typeof value === 'string' && value.includes('/api/media/');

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
 * Validates profilePicUrl before writing to MongoDB.
 * Allows: '', own /api/media/ proxy URL, http(s) URL, or magic-byte verified JPG/PNG/WebP data URL.
 */
export const validateImageUploadValue = (value) => {
  if (value === undefined || value === null || value === '') {
    return { valid: true, preserveExisting: false };
  }
  if (typeof value !== 'string') {
    return { valid: false, message: 'Invalid image payload format.' };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: true, preserveExisting: false };
  }
  if (isOwnMediaUrl(trimmed)) {
    return { valid: true, preserveExisting: true };
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      new URL(trimmed);
      return { valid: true, preserveExisting: false };
    } catch {
      return { valid: false, message: 'Invalid image URL.' };
    }
  }
  if (!trimmed.startsWith('data:image/')) {
    return { valid: false, message: 'Unsupported image input. Upload a valid JPG, PNG, or WebP file.' };
  }
  if (/^data:image\/svg/i.test(trimmed)) {
    return { valid: false, message: 'SVG images are blocked for security reasons. Use JPG, PNG, or WebP.' };
  }

  const parsed = parseDataUrlImage(trimmed);
  if (!parsed) {
    return {
      valid: false,
      message: 'Invalid image file signature (magic-byte check failed). Only genuine JPG, PNG, or WebP files under 5MB are allowed.',
    };
  }

  return { valid: true, preserveExisting: false, detectedMime: parsed.contentType };
};

export const resolveMediaUrl = (req, type, id, rawUrl, updatedAt = null) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (rawUrl !== MEDIA_PROXY_MARKER && !rawUrl.startsWith('data:image/')) return rawUrl;

  const host = req.get('host');
  if (!host) return rawUrl === MEDIA_PROXY_MARKER ? `/api/media/${type}/${id}` : rawUrl;

  const protocol = req.protocol || 'http';
  const version = updatedAt ? new Date(updatedAt).getTime() : '';
  const query = version ? `?v=${version}` : '';
  return `${protocol}://${host}/api/media/${type}/${id}${query}`;
};
