import express from 'express';
import {
  submitQuiz,
  getTeacherQuizResults,
  getStudentSubmissions,
  getRecentSubmissions,
} from '../controllers/submissionController.js';
import { protect } from '../middleware/authMiddleware.js';
import { studentOnly, teacherOnly } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Student submission
router.post('/quiz/:id/submit', protect, studentOnly, submitQuiz);
router.get('/student/submissions', protect, studentOnly, getStudentSubmissions);

// Teacher results
router.get('/quiz/:id/results', protect, teacherOnly, getTeacherQuizResults);
router.get('/teacher/recent-submissions', protect, teacherOnly, getRecentSubmissions);

export default router;
