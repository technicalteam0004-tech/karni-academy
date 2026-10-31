import express from 'express';
import {
  loginTeacher,
  getTeacherProfile,
  updateTeacherProfile,
  getDashboardStats,
  getAllStudents,
} from '../controllers/teacherAuthController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/login', loginTeacher);
router.route('/profile').get(protect, getTeacherProfile).put(protect, updateTeacherProfile);
router.get('/dashboard-stats', protect, getDashboardStats);
router.get('/recent-submissions', protect, getDashboardStats);
router.get('/students', protect, getAllStudents);

export default router;

