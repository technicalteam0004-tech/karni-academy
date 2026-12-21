import express from 'express';
import {
  createQuiz,
  getQuizzes,
  getQuizById,
  updateQuiz,
  deleteQuiz,
} from '../controllers/quizController.js';
import {
  startQuizAttempt,
  recordQuizViolation,
  submitQuiz,
  getTeacherQuizResults,
} from '../controllers/submissionController.js';
import { protect } from '../middleware/authMiddleware.js';
import { studentOnly, teacherOnly } from '../middleware/roleMiddleware.js';
import { expensiveRouteLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { validateObjectIdParam } from '../middleware/sanitizeMiddleware.js';
import {
  idParamsSchema,
  quizCreateBodySchema,
  quizUpdateBodySchema,
  quizSubmitBodySchema,
  quizViolationBodySchema,
  paginationQuerySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.post('/create', protect, teacherOnly, validate({ body: quizCreateBodySchema }), createQuiz);
router.get('/all', protect, getQuizzes);
router.get('/:id', protect, validateObjectIdParam('id'), validate({ params: idParamsSchema }), getQuizById);
router.put('/:id', protect, teacherOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema, body: quizUpdateBodySchema }), updateQuiz);
router.delete('/:id', protect, teacherOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema }), deleteQuiz);

// Quiz attempt start, violation tracking, submission & results
router.post('/:id/start', protect, studentOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema }), startQuizAttempt);
router.post('/:id/violation', protect, studentOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema, body: quizViolationBodySchema }), recordQuizViolation);
router.post('/:id/submit', protect, studentOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema, body: quizSubmitBodySchema }), submitQuiz);
router.get('/:id/results', protect, teacherOnly, expensiveRouteLimiter, validateObjectIdParam('id'), validate({ params: idParamsSchema, query: paginationQuerySchema }), getTeacherQuizResults);

export default router;
