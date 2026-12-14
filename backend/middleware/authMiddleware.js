import jwt from 'jsonwebtoken';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import memoryCache from '../utils/cache.js';
import { getJwtSecret } from '../utils/generateToken.js';
import { AUTH_COOKIE_NAME, parseCookies, clearAuthCookie } from '../utils/cookieHelper.js';

const getPasswordChangedAtMs = async (role, id) => {
  const cacheKey = `auth:pwchanged:${role}:${id}`;
  const cached = memoryCache.get(cacheKey);
  if (cached !== null) {
    return cached;
  }

  const Model = role === 'teacher' ? Teacher : Student;
  const userDoc = await Model.findById(id).select('passwordChangedAt').lean();
  if (!userDoc) {
    return -1; // Account no longer exists
  }

  const ts = userDoc.passwordChangedAt ? new Date(userDoc.passwordChangedAt).getTime() : 0;
  memoryCache.set(cacheKey, ts, 300); // 5 min cache, invalidated immediately on password change/reset
  return ts;
};

export const protect = async (req, res, next) => {
  let token = null;

  // Prefer HttpOnly cookie; fall back to Authorization Bearer header for non-browser clients
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[AUTH_COOKIE_NAME]) {
    token = cookies[AUTH_COOKIE_NAME];
  } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());

    // Reject tokens issued before the user's password was changed/reset, or for deleted accounts
    const pwChangedMs = await getPasswordChangedAtMs(decoded.role, decoded.id);
    if (pwChangedMs === -1) {
      clearAuthCookie(req, res);
      return res.status(401).json({ message: 'Account not found. Please login again.' });
    }
    if (pwChangedMs > 0 && decoded.iat && decoded.iat * 1000 < pwChangedMs) {
      clearAuthCookie(req, res);
      return res.status(401).json({ message: 'Session expired due to password change. Please login again.' });
    }

    req.user = decoded;
    return next();
  } catch (error) {
    clearAuthCookie(req, res);
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
};
