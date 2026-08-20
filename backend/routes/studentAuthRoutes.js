import express from 'express';
import {
  registerStudent,
  loginStudent,
  getStudentProfile,
  updateStudentProfile,
} from '../controllers/studentAuthController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', registerStudent);
router.post('/login', loginStudent);
router.route('/profile').get(protect, getStudentProfile).put(protect, updateStudentProfile);

export default router;

