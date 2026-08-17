import express from 'express';
import {
  uploadVideo,
  getVideos,
  getVideoById,
  updateVideo,
  deleteVideo,
} from '../controllers/videoController.js';
import { protect } from '../middleware/authMiddleware.js';
import { teacherOnly } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.post('/upload', protect, teacherOnly, uploadVideo);
router.get('/all', protect, getVideos);
router.get('/:id', protect, getVideoById);
router.put('/:id', protect, teacherOnly, updateVideo);
router.delete('/:id', protect, teacherOnly, deleteVideo);

export default router;
