export const AUTH_COOKIE_NAME = 'karni_token';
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

export const getCookieOptions = (req) => {
  const isHttps =
    req?.secure ||
    req?.headers?.['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: Boolean(isHttps),
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
    maxAge: SEVEN_DAYS_MS,
  };
};

export const setAuthCookie = (req, res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions(req));
};

export const clearAuthCookie = (req, res) => {
  const opts = getCookieOptions(req);
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
};
