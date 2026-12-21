import crypto from 'node:crypto';
import { CSRF_COOKIE_NAME, parseCookies } from '../utils/cookieHelper.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const getRequestOrigin = (req) => {
  const originHeader = req.headers.origin;
  if (originHeader) {
    return originHeader.trim().replace(/\/+$/, '');
  }
  const referer = req.headers.referer;
  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      return null;
    }
  }
  return null;
};

export const requireJsonContentType = (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const contentType = req.headers['content-type'] || '';
  const contentLength = Number(req.headers['content-length'] || 0);
  const hasBody = contentLength > 0 || Boolean(req.headers['transfer-encoding']);

  if (contentType && !contentType.toLowerCase().includes('application/json')) {
    return res.status(415).json({ message: 'Content-Type must be application/json' });
  }
  if (hasBody && !req.is('application/json')) {
    return res.status(415).json({ message: 'Content-Type must be application/json' });
  }

  return next();
};

export const createCsrfMiddleware = (allowedOrigins) => (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const origin = getRequestOrigin(req);
  const hasCookies = Boolean(req.headers.cookie);

  if (origin) {
    if (!allowedOrigins.has(origin)) {
      return res.status(403).json({ message: 'CSRF origin check failed' });
    }
  } else if (hasCookies || process.env.NODE_ENV === 'production') {
    return res.status(403).json({ message: 'Missing Origin or Referer header' });
  }

  const cookies = parseCookies(req.headers.cookie);
  const csrfCookie = cookies[CSRF_COOKIE_NAME];
  const csrfHeader = req.headers['x-csrf-token'];

  if (
    typeof csrfCookie !== 'string' ||
    typeof csrfHeader !== 'string' ||
    !csrfCookie ||
    !csrfHeader
  ) {
    return res.status(403).json({ message: 'Invalid or missing CSRF token' });
  }

  const cookieBuf = Buffer.from(csrfCookie, 'utf8');
  const headerBuf = Buffer.from(csrfHeader, 'utf8');
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    return res.status(403).json({ message: 'Invalid or missing CSRF token' });
  }

  return next();
};
