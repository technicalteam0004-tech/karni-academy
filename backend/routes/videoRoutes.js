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
import { validate } from '../middleware/validateMiddleware.js';
import { validateObjectIdParam } from '../middleware/sanitizeMiddleware.js';
import {
  idParamsSchema,
  videoUploadBodySchema,
  videoUpdateBodySchema,
  videoListQuerySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.post('/upload', protect, teacherOnly, validate({ body: videoUploadBodySchema }), uploadVideo);
router.get('/all', protect, validate({ query: videoListQuerySchema }), getVideos);
router.get('/:id', protect, validateObjectIdParam('id'), validate({ params: idParamsSchema }), getVideoById);
router.put('/:id', protect, teacherOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema, body: videoUpdateBodySchema }), updateVideo);
router.delete('/:id', protect, teacherOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema }), deleteVideo);

export default router;
