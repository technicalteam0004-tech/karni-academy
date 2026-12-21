import express from 'express';
import {
  getAchievers,
  createAchiever,
  updateAchiever,
  deleteAchiever,
} from '../controllers/achieverController.js';
import { protect } from '../middleware/authMiddleware.js';
import { teacherOnly } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { validateObjectIdParam } from '../middleware/sanitizeMiddleware.js';
import {
  idParamsSchema,
  achieverCreateBodySchema,
  achieverUpdateBodySchema,
  paginationQuerySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.get('/', protect, validate({ query: paginationQuerySchema }), getAchievers);
router.post('/', protect, teacherOnly, validate({ body: achieverCreateBodySchema }), createAchiever);
router.put('/:id', protect, teacherOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema, body: achieverUpdateBodySchema }), updateAchiever);
router.delete('/:id', protect, teacherOnly, validateObjectIdParam('id'), validate({ params: idParamsSchema }), deleteAchiever);

export default router;
