import express from 'express';
import {
  loginTeacher,
  getTeacherProfile,
  updateTeacherProfile,
} from '../controllers/teacherAuthController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/login', loginTeacher);
router.route('/profile').get(protect, getTeacherProfile).put(protect, updateTeacherProfile);

export default router;

