import express from 'express';
import {
  submitQuiz,
  getTeacherQuizResults,
  getStudentSubmissions,
  allowRetake,
  getLeaderboard,
} from '../controllers/submissionController.js';
import { protect } from '../middleware/authMiddleware.js';
import { studentOnly, teacherOnly } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Student submission
router.post('/quiz/:id/submit', protect, studentOnly, submitQuiz);
router.get('/student/submissions', protect, studentOnly, getStudentSubmissions);

// Leaderboard
router.get('/submissions/leaderboard/:quizId', protect, getLeaderboard);

// Teacher results & retake control
router.get('/quiz/:id/results', protect, teacherOnly, getTeacherQuizResults);
router.post('/submissions/:id/allow-retake', protect, teacherOnly, allowRetake);

export default router;
