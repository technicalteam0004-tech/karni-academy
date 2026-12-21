import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import {
  REFRESH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  parseCookies,
  clearAuthCookie,
  clearRefreshCookie,
  setCsrfCookie,
} from '../utils/cookieHelper.js';
import { rotateRefreshSession, revokeRefreshTokenByRaw } from '../utils/authSessionHelper.js';
import { getTeacherProfile } from '../controllers/teacherAuthController.js';
import { getStudentProfile } from '../controllers/studentAuthController.js';
import { recordAuditEvent } from '../utils/auditLogger.js';

const router = express.Router();

// @desc    Issue CSRF token cookie + JSON value for SPA state-changing requests
// @route   GET /api/auth/csrf
// @access  Public
router.get('/csrf', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const existingCsrf = cookies[CSRF_COOKIE_NAME];
  const csrfToken = setCsrfCookie(req, res, existingCsrf || undefined);
  return res.json({ csrfToken });
});

// @desc    Hydrate current logged-in user from HttpOnly JWT cookie (also ensures CSRF cookie)
// @route   GET /api/auth/me
// @access  Private
router.get(
  '/me',
  (req, res, next) => {
    const cookies = parseCookies(req.headers.cookie);
    const csrfToken = setCsrfCookie(req, res, cookies[CSRF_COOKIE_NAME] || undefined);
    res.locals.csrfToken = csrfToken;
    next();
  },
  protect,
  (req, res) => {
    if (req.user?.role === 'teacher') {
      return getTeacherProfile(req, res);
    }
    return getStudentProfile(req, res);
  }
);

// @desc    Rotate refresh token and issue fresh short-lived access JWT cookie
// @route   POST /api/auth/refresh
// @access  Cookie-authenticated
router.post('/refresh', async (req, res) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const rawRefresh = cookies[REFRESH_COOKIE_NAME];
    const result = await rotateRefreshSession(req, res, rawRefresh);

    if (!result.ok) {
      res.locals.auditLogged = true;
      await recordAuditEvent({ req, action: 'auth_refresh_failed', outcome: 'failure' });
      clearAuthCookie(req, res);
      clearRefreshCookie(req, res);
      return res.status(401).json({ message: 'Session expired. Please login again.' });
    }

    return res.json({ ok: true, csrfToken: result.csrfToken });
  } catch (error) {
    return res.status(500).json({ message: 'Internal Server Error' });
  }
});

// @desc    Logout user, revoke refresh token in DB, clear cookies & rotate CSRF cookie
// @route   POST /api/auth/logout
// @access  Public
router.post('/logout', async (req, res) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    await revokeRefreshTokenByRaw(cookies[REFRESH_COOKIE_NAME]);
  } catch {
    // Still clear client cookies even if DB revocation encounters an error
  }
  clearAuthCookie(req, res);
  clearRefreshCookie(req, res);
  await recordAuditEvent({ req, action: 'auth_logout', outcome: 'success' });
  const csrfToken = setCsrfCookie(req, res);
  return res.json({ message: 'Logged out successfully', csrfToken });
});

export default router;
