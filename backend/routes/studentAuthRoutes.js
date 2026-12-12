import express from 'express';
import {
  registerStudent,
  loginStudent,
  getStudentProfile,
  updateStudentProfile,
} from '../controllers/studentAuthController.js';
import { protect } from '../middleware/authMiddleware.js';
import { studentOnly } from '../middleware/roleMiddleware.js';
import { authLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

router.post('/register', authLimiter, registerStudent);
router.post('/login', authLimiter, loginStudent);
router
  .route('/profile')
  .get(protect, studentOnly, getStudentProfile)
  .put(protect, studentOnly, updateStudentProfile);

export default router;

