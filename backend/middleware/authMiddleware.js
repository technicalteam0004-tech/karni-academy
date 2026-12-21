import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import memoryCache from '../utils/cache.js';
import { verifyAccessToken } from '../utils/generateToken.js';
import {
  AUTH_COOKIE_NAME,
  parseCookies,
  clearAuthCookie,
  clearRefreshCookie,
} from '../utils/cookieHelper.js';

const getAuthCacheTtlSec = () => {
  if (process.env.AUTH_CACHE_TTL_SEC !== undefined) {
    const raw = Number(process.env.AUTH_CACHE_TTL_SEC);
    return Number.isFinite(raw) && raw > 0 ? Math.min(15, Math.round(raw)) : 0;
  }
  return process.env.NODE_ENV === 'test' ? 0 : 5;
};

export const protect = async (req, res, next) => {
  let token = null;

  const cookies = parseCookies(req.headers.cookie);
  if (cookies[AUTH_COOKIE_NAME]) {
    token = cookies[AUTH_COOKIE_NAME];
  } else if (
    process.env.ALLOW_BEARER_AUTH === 'true' &&
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }

  try {
    const decoded = verifyAccessToken(token);

    const isStudent = decoded.role === 'student';
    const Model = decoded.role === 'teacher' ? Teacher : Student;
    const authCacheKey = `auth:user:${decoded.role}:${decoded.id}`;
    const cacheTtlSec = getAuthCacheTtlSec();

    let userDoc = cacheTtlSec > 0 ? memoryCache.get(authCacheKey) : null;
    if (!userDoc) {
      const selectFields = isStudent
        ? 'passwordChangedAt tokenVersion role isAdmin className'
        : 'passwordChangedAt tokenVersion role isAdmin';
      userDoc = await Model.findById(decoded.id)
        .select(selectFields)
        .lean();
      if (userDoc && cacheTtlSec > 0) {
        memoryCache.set(authCacheKey, userDoc, cacheTtlSec);
      }
    }

    if (!userDoc || userDoc.role !== decoded.role) {
      memoryCache.del(authCacheKey);
      clearAuthCookie(req, res);
      clearRefreshCookie(req, res);
      return res.status(401).json({ message: 'Account not found. Please login again.' });
    }

    if ((decoded.tv ?? 0) !== (userDoc.tokenVersion ?? 0)) {
      memoryCache.del(authCacheKey);
      clearAuthCookie(req, res);
      clearRefreshCookie(req, res);
      return res.status(401).json({ message: 'Session expired. Please login again.' });
    }

    if (userDoc.passwordChangedAt && decoded.iat) {
      const pwChangedMs = new Date(userDoc.passwordChangedAt).getTime();
      if (decoded.iat * 1000 < pwChangedMs) {
        memoryCache.del(authCacheKey);
        clearAuthCookie(req, res);
        clearRefreshCookie(req, res);
        return res.status(401).json({ message: 'Session expired due to password change. Please login again.' });
      }
    }

    req.user = {
      id: String(userDoc._id),
      role: userDoc.role,
      isAdmin: Boolean(userDoc.isAdmin),
      ...(isStudent ? { className: userDoc.className || '' } : {}),
      tv: userDoc.tokenVersion || 0,
    };
    return next();
  } catch (error) {
    clearAuthCookie(req, res);
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
};
