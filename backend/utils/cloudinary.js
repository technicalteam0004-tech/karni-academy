import crypto from 'node:crypto';
import { logger } from './logger.js';

const CLOUDINARY_API_BASE = 'https://api.cloudinary.com/v1_1';
const CLOUDINARY_CDN_HOST = 'res.cloudinary.com';
const REQUEST_TIMEOUT_MS = 15000;

export const getCloudinaryConfig = () => ({
  cloudName: String(process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
  apiKey: String(process.env.CLOUDINARY_API_KEY || '').trim(),
  apiSecret: String(process.env.CLOUDINARY_API_SECRET || '').trim(),
});

export const isCloudinaryConfigured = () => {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  return Boolean(cloudName && apiKey && apiSecret);
};

/**
 * Verify a URL is an HTTPS asset hosted on our configured Cloudinary cloud
 * (prevents arbitrary external URLs / phishing redirects / tracking pixels).
 */
export const isCloudinaryAssetUrl = (rawUrl) => {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://')) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== CLOUDINARY_CDN_HOST) {
      return false;
    }
    const { cloudName } = getCloudinaryConfig();
    if (cloudName) {
      return parsed.pathname.startsWith(`/${cloudName}/image/upload/`);
    }
    return /^\/[^/]+\/image\/upload\//.test(parsed.pathname);
  } catch {
    return false;
  }
};

export const signCloudinaryParams = (params, apiSecret) => {
  const canonical = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  return crypto.createHash('sha1').update(`${canonical}${apiSecret}`).digest('hex');
};

/**
 * Upload a sanitized WebP image buffer to Cloudinary via signed HTTPS multipart upload.
 */
export const uploadBufferToCloudinary = async (
  buffer,
  { folder, publicId, contentType = 'image/webp' }
) => {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary is not configured');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signParams = {
    folder,
    invalidate: 'true',
    overwrite: 'true',
    public_id: publicId,
    timestamp,
  };
  const signature = signCloudinaryParams(signParams, apiSecret);

  const form = new FormData();
  form.append('file', new Blob([buffer], { type: contentType }), `${publicId}.webp`);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);
  form.append('folder', folder);
  form.append('public_id', publicId);
  form.append('overwrite', 'true');
  form.append('invalidate', 'true');

  const response = await fetch(`${CLOUDINARY_API_BASE}/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.secure_url) {
    const errMsg = payload?.error?.message || `HTTP ${response.status}`;
    throw new Error(`Cloudinary upload failed: ${errMsg}`);
  }

  return {
    secureUrl: payload.secure_url,
    publicId: payload.public_id,
  };
};

/**
 * Best-effort deletion of a single Cloudinary asset by public_id.
 */
export const destroyCloudinaryAsset = async (publicId) => {
  const cleanId = String(publicId || '').trim();
  if (!cleanId || !isCloudinaryConfigured()) return false;

  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signCloudinaryParams(
      { invalidate: 'true', public_id: cleanId, timestamp },
      apiSecret
    );

    const body = new URLSearchParams({
      public_id: cleanId,
      invalidate: 'true',
      api_key: apiKey,
      timestamp: String(timestamp),
      signature,
    });

    const response = await fetch(`${CLOUDINARY_API_BASE}/${encodeURIComponent(cloudName)}/image/destroy`, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return response.ok;
  } catch (err) {
    logger.warn({ errMsg: err?.message, publicId: cleanId }, 'cloudinary_destroy_failed');
    return false;
  }
};

/**
 * Best-effort bulk deletion of all Cloudinary image assets matching a folder prefix.
 */
export const deleteCloudinaryPrefix = async (prefix) => {
  const cleanPrefix = String(prefix || '').trim();
  if (!cleanPrefix || !isCloudinaryConfigured()) return false;

  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  try {
    const authHeader = `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`;
    const url = `${CLOUDINARY_API_BASE}/${encodeURIComponent(cloudName)}/resources/image/upload?prefix=${encodeURIComponent(cleanPrefix)}`;

    const response = await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: authHeader },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return response.ok;
  } catch (err) {
    logger.warn({ errMsg: err?.message, prefix: cleanPrefix }, 'cloudinary_prefix_delete_failed');
    return false;
  }
};
