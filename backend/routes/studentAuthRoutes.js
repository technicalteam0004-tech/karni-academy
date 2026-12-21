import express from 'express';
import {
  registerStudent,
  loginStudent,
  getStudentProfile,
  updateStudentProfile,
} from '../controllers/studentAuthController.js';
import { getStudentHome } from '../controllers/homeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { studentOnly } from '../middleware/roleMiddleware.js';
import { authLimiter, registerLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  studentRegisterBodySchema,
  studentLoginBodySchema,
  studentProfileUpdateBodySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.post('/register', registerLimiter, validate({ body: studentRegisterBodySchema }), registerStudent);
router.post('/login', authLimiter, validate({ body: studentLoginBodySchema }), loginStudent);
router.get('/home', protect, studentOnly, getStudentHome);
router
  .route('/profile')
  .get(protect, studentOnly, getStudentProfile)
  .put(protect, studentOnly, validate({ body: studentProfileUpdateBodySchema }), updateStudentProfile);

export default router;

