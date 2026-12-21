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
import { expensiveRouteLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { validateObjectIdParam } from '../middleware/sanitizeMiddleware.js';
import {
  idParamsSchema,
  quizIdParamsSchema,
  quizSubmitBodySchema,
  paginationQuerySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.post('/quiz/:id/submit', protect, studentOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema, body: quizSubmitBodySchema }), submitQuiz);
router.get('/student/submissions', protect, studentOnly, validate({ query: paginationQuerySchema }), getStudentSubmissions);

// Leaderboard (keyed per authenticated user so shared classroom Wi-Fi isn't penalized)
router.get('/submissions/leaderboard/:quizId', protect, expensiveRouteLimiter, validateObjectIdParam('quizId'), validate({ params: quizIdParamsSchema, query: paginationQuerySchema }), getLeaderboard);

// Teacher results & retake control
router.get('/quiz/:id/results', protect, teacherOnly, expensiveRouteLimiter, validateObjectIdParam('id'), validate({ params: idParamsSchema, query: paginationQuerySchema }), getTeacherQuizResults);
router.post('/submissions/:id/allow-retake', protect, teacherOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema }), allowRetake);

export default router;
