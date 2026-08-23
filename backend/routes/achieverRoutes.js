import express from 'express';
import {
  getAchievers,
  createAchiever,
  updateAchiever,
  deleteAchiever,
} from '../controllers/achieverController.js';
import { protect } from '../middleware/authMiddleware.js';
import { teacherOnly } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.get('/', protect, getAchievers);
router.post('/', protect, teacherOnly, createAchiever);
router.put('/:id', protect, teacherOnly, updateAchiever);
router.delete('/:id', protect, teacherOnly, deleteAchiever);

export default router;
