import express from 'express';
import {
  loginTeacher,
  getTeacherProfile,
  updateTeacherProfile,
  getDashboardStats,
  getAllStudents,
  resetStudentPassword,
  deleteStudent,
  deleteAllStudents,
} from '../controllers/teacherAuthController.js';
import { getTeacherHome } from '../controllers/homeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { teacherOnly } from '../middleware/roleMiddleware.js';
import { authLimiter, expensiveRouteLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { validateObjectIdParam } from '../middleware/sanitizeMiddleware.js';
import {
  teacherLoginBodySchema,
  teacherProfileUpdateBodySchema,
  resetStudentPasswordBodySchema,
  idParamsSchema,
  paginationQuerySchema,
} from '../validators/schemas.js';

const router = express.Router();

router.post('/login', authLimiter, validate({ body: teacherLoginBodySchema }), loginTeacher);
router
  .route('/profile')
  .get(protect, teacherOnly, getTeacherProfile)
  .put(protect, teacherOnly, validate({ body: teacherProfileUpdateBodySchema }), updateTeacherProfile);
router.get('/home', protect, teacherOnly, getTeacherHome);
router.get('/dashboard-stats', protect, teacherOnly, getDashboardStats);
router.get('/recent-submissions', protect, teacherOnly, getDashboardStats);
router.get('/students', protect, teacherOnly, expensiveRouteLimiter, validate({ query: paginationQuerySchema }), getAllStudents);
router.put(
  '/students/:id/reset-password',
  protect,
  teacherOnly,
  validateObjectIdParam('id'),
  validate({ params: idParamsSchema, body: resetStudentPasswordBodySchema }),
  resetStudentPassword
);
router.delete('/students', protect, teacherOnly, deleteAllStudents);
router.delete(
  '/students/:id',
  protect,
  teacherOnly,
  validateObjectIdParam('id'),
  validate({ params: idParamsSchema }),
  deleteStudent
);

export default router;

