import express from 'express';
import request from 'supertest';
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_secret_with_at_least_32_characters_for_vitest';
  process.env.MONGO_URI = 'mongodb://localhost:27017/karni_test';
  process.env.FRONTEND_URL = 'http://localhost:5173';
});

import teacherAuthRoutes from '../routes/teacherAuthRoutes.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import Submission from '../models/Submission.js';
import Attempt from '../models/Attempt.js';
import RefreshToken from '../models/RefreshToken.js';
import Achiever from '../models/Achiever.js';
import AuditLog from '../models/AuditLog.js';
import memoryCache from '../utils/cache.js';
import generateToken from '../utils/generateToken.js';

const TEACHER_ID = '507f1f77bcf86cd799439011';
const STUDENT_ID = '507f1f77bcf86cd799439022';

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use('/api/teacher', teacherAuthRoutes);
  app.use((err, req, res, _next) => {
    res.status(err.statusCode || 500).json({ message: err.message });
  });
  return app;
};

describe('Teacher student deletion endpoints', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    memoryCache.flush();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const app = buildApp();
    const resAll = await request(app).delete('/api/teacher/students');
    expect(resAll.status).toBe(401);

    const resOne = await request(app).delete(`/api/teacher/students/${STUDENT_ID}`);
    expect(resOne.status).toBe(401);
  });

  it('forbids student role with 403 on single and bulk delete', async () => {
    const app = buildApp();
    const studentToken = generateToken(STUDENT_ID, 'student', 0);

    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ _id: STUDENT_ID, role: 'student', tokenVersion: 0 }) }),
    });

    const resAll = await request(app)
      .delete('/api/teacher/students')
      .set('Cookie', `karni_token=${studentToken}`);
    expect(resAll.status).toBe(403);

    const resOne = await request(app)
      .delete(`/api/teacher/students/${STUDENT_ID}`)
      .set('Cookie', `karni_token=${studentToken}`);
    expect(resOne.status).toBe(403);
  });

  it('returns 400 on invalid student ObjectId and 404 when student is missing', async () => {
    const app = buildApp();
    const teacherToken = generateToken(TEACHER_ID, 'teacher', 0);

    vi.spyOn(Teacher, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ _id: TEACHER_ID, role: 'teacher', isAdmin: true, tokenVersion: 0 }) }),
    });

    const invalidRes = await request(app)
      .delete('/api/teacher/students/not-an-object-id')
      .set('Cookie', `karni_token=${teacherToken}`);
    expect(invalidRes.status).toBe(400);

    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => null }),
    });

    const notFoundRes = await request(app)
      .delete(`/api/teacher/students/${STUDENT_ID}`)
      .set('Cookie', `karni_token=${teacherToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  it('allows teacher to delete a single student with full cascade cleanup and audit log', async () => {
    const app = buildApp();
    const teacherToken = generateToken(TEACHER_ID, 'teacher', 0);

    vi.spyOn(Teacher, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ _id: TEACHER_ID, role: 'teacher', isAdmin: true, tokenVersion: 0 }) }),
    });
    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({
        lean: async () => ({ _id: STUDENT_ID, name: 'Load Test Student 84', rollNo: 'LTSTU084' }),
      }),
    });

    const delStudentSpy = vi.spyOn(Student, 'deleteOne').mockResolvedValue({ deletedCount: 1 });
    const delSubSpy = vi.spyOn(Submission, 'deleteMany').mockResolvedValue({ deletedCount: 2 });
    const delAttemptSpy = vi.spyOn(Attempt, 'deleteMany').mockResolvedValue({ deletedCount: 1 });
    const delRefreshSpy = vi.spyOn(RefreshToken, 'deleteMany').mockResolvedValue({ deletedCount: 1 });
    const unlinkAchieverSpy = vi.spyOn(Achiever, 'updateMany').mockResolvedValue({ modifiedCount: 0 });
    const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({});

    memoryCache.set('teacher:students:v1', 'cached');
    memoryCache.set('submissions:quiz:1', 'cached');

    const res = await request(app)
      .delete(`/api/teacher/students/${STUDENT_ID}`)
      .set('Cookie', `karni_token=${teacherToken}`);

    expect(res.status).toBe(200);
    expect(res.body.deletedId).toBe(STUDENT_ID);
    expect(delStudentSpy).toHaveBeenCalledWith({ _id: STUDENT_ID });
    expect(delSubSpy).toHaveBeenCalledWith({ studentId: STUDENT_ID });
    expect(delAttemptSpy).toHaveBeenCalledWith({ studentId: STUDENT_ID });
    expect(delRefreshSpy).toHaveBeenCalledWith({ userId: STUDENT_ID, role: 'student' });
    expect(unlinkAchieverSpy).toHaveBeenCalledWith({ studentId: STUDENT_ID }, { $unset: { studentId: '' } });
    expect(memoryCache.get('teacher:students:v1')).toBeNull();
    expect(memoryCache.get('submissions:quiz:1')).toBeNull();
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'teacher_delete_student',
        targetType: 'student',
        targetId: STUDENT_ID,
        outcome: 'success',
      })
    );
  });

  it('allows teacher to delete all students with full cascade cleanup and audit log', async () => {
    const app = buildApp();
    const teacherToken = generateToken(TEACHER_ID, 'teacher', 0);

    vi.spyOn(Teacher, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ _id: TEACHER_ID, role: 'teacher', isAdmin: true, tokenVersion: 0 }) }),
    });

    const delAllStudentsSpy = vi.spyOn(Student, 'deleteMany').mockResolvedValue({ deletedCount: 12 });
    const delAllSubSpy = vi.spyOn(Submission, 'deleteMany').mockResolvedValue({ deletedCount: 25 });
    const delAllAttemptSpy = vi.spyOn(Attempt, 'deleteMany').mockResolvedValue({ deletedCount: 12 });
    const delAllRefreshSpy = vi.spyOn(RefreshToken, 'deleteMany').mockResolvedValue({ deletedCount: 12 });
    const unlinkAllAchieverSpy = vi.spyOn(Achiever, 'updateMany').mockResolvedValue({ modifiedCount: 2 });
    const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({});

    memoryCache.set('teacher:students:v1', 'cached');
    memoryCache.set('home:teacher:v1', 'cached');

    const res = await request(app)
      .delete('/api/teacher/students')
      .set('Cookie', `karni_token=${teacherToken}`);

    expect(res.status).toBe(200);
    expect(res.body.deletedCount).toBe(12);
    expect(delAllStudentsSpy).toHaveBeenCalledWith({});
    expect(delAllSubSpy).toHaveBeenCalledWith({});
    expect(delAllAttemptSpy).toHaveBeenCalledWith({});
    expect(delAllRefreshSpy).toHaveBeenCalledWith({ role: 'student' });
    expect(unlinkAllAchieverSpy).toHaveBeenCalledWith({}, { $unset: { studentId: '' } });
    expect(memoryCache.get('teacher:students:v1')).toBeNull();
    expect(memoryCache.get('home:teacher:v1')).toBeNull();
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'teacher_delete_all_students',
        targetType: 'student',
        outcome: 'success',
      })
    );
  });
});
