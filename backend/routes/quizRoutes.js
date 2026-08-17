import express from 'express';
import {
  createQuiz,
  getQuizzes,
  getQuizById,
  updateQuiz,
  deleteQuiz,
} from '../controllers/quizController.js';
import { protect } from '../middleware/authMiddleware.js';
import { teacherOnly } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.post('/create', protect, teacherOnly, createQuiz);
router.get('/all', protect, getQuizzes);
router.get('/:id', protect, getQuizById);
router.put('/:id', protect, teacherOnly, updateQuiz);
router.delete('/:id', protect, teacherOnly, deleteQuiz);

export default router;
