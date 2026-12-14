import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { clearAuthCookie } from '../utils/cookieHelper.js';
import { getTeacherProfile } from '../controllers/teacherAuthController.js';
import { getStudentProfile } from '../controllers/studentAuthController.js';

const router = express.Router();

// @desc    Hydrate current logged-in user from HttpOnly JWT cookie
// @route   GET /api/auth/me
// @access  Private
router.get('/me', protect, (req, res) => {
  if (req.user?.role === 'teacher') {
    return getTeacherProfile(req, res);
  }
  return getStudentProfile(req, res);
});

// @desc    Logout user & clear HttpOnly JWT cookie
// @route   POST /api/auth/logout
// @access  Public
router.post('/logout', (req, res) => {
  clearAuthCookie(req, res);
  return res.json({ message: 'Logged out successfully' });
});

export default router;
