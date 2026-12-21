import crypto from 'node:crypto';

export const AUTH_COOKIE_NAME = 'karni_token';
export const REFRESH_COOKIE_NAME = 'karni_refresh';
export const CSRF_COOKIE_NAME = 'karni_csrf';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const parseCookies = (cookieHeader = '') => {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  cookieHeader.split(';').forEach((part) => {
    const eqIdx = part.indexOf('=');
    if (eqIdx > -1) {
      const key = part.slice(0, eqIdx).trim();
      const rawVal = part.slice(eqIdx + 1).trim();
      try {
        cookies[key] = decodeURIComponent(rawVal);
      } catch {
        cookies[key] = rawVal;
      }
    }
  });
  return cookies;
};

export const getCookieOptions = (
  req,
  { httpOnly = true, maxAge = FIFTEEN_MINUTES_MS, path = '/' } = {}
) => {
  const isHttps =
    req?.secure ||
    req?.headers?.['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  const sameOriginProxy = process.env.SAME_ORIGIN_PROXY === 'true';
  const sameSite = sameOriginProxy ? 'strict' : isHttps ? 'none' : 'lax';

  return {
    httpOnly,
    secure: Boolean(isHttps),
    sameSite,
    path,
    maxAge,
  };
};

export const setAuthCookie = (req, res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions(req, { httpOnly: true, maxAge: FIFTEEN_MINUTES_MS }));
};

export const clearAuthCookie = (req, res) => {
  const opts = getCookieOptions(req, { httpOnly: true });
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
};

export const setRefreshCookie = (req, res, rawRefreshToken) => {
  res.cookie(
    REFRESH_COOKIE_NAME,
    rawRefreshToken,
    getCookieOptions(req, { httpOnly: true, maxAge: SEVEN_DAYS_MS, path: '/api/auth' })
  );
};

export const clearRefreshCookie = (req, res) => {
  const opts = getCookieOptions(req, { httpOnly: true, path: '/api/auth' });
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
};

export const generateCsrfToken = () => crypto.randomBytes(32).toString('base64url');

export const setCsrfCookie = (req, res, token = generateCsrfToken()) => {
  res.cookie(CSRF_COOKIE_NAME, token, getCookieOptions(req, { httpOnly: false, maxAge: SEVEN_DAYS_MS }));
  return token;
};

export const clearCsrfCookie = (req, res) => {
  const opts = getCookieOptions(req, { httpOnly: false });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
};
