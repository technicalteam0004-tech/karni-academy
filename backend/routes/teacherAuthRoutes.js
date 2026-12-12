import express from 'express';
import {
  loginTeacher,
  getTeacherProfile,
  updateTeacherProfile,
  getDashboardStats,
  getAllStudents,
  resetStudentPassword,
} from '../controllers/teacherAuthController.js';
import { protect } from '../middleware/authMiddleware.js';
import { teacherOnly } from '../middleware/roleMiddleware.js';
import { authLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

router.post('/login', authLimiter, loginTeacher);
router
  .route('/profile')
  .get(protect, teacherOnly, getTeacherProfile)
  .put(protect, teacherOnly, updateTeacherProfile);
router.get('/dashboard-stats', protect, teacherOnly, getDashboardStats);
router.get('/recent-submissions', protect, teacherOnly, getDashboardStats);
router.get('/students', protect, teacherOnly, getAllStudents);
router.put('/students/:id/reset-password', protect, teacherOnly, resetStudentPassword);

export default router;

