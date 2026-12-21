import { describe, it, expect, vi, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import generateToken from '../utils/generateToken.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import Quiz from '../models/Quiz.js';
import Video from '../models/Video.js';
import Achiever from '../models/Achiever.js';
import Submission from '../models/Submission.js';
import Attempt from '../models/Attempt.js';
import quizRoutes from '../routes/quizRoutes.js';
import videoRoutes from '../routes/videoRoutes.js';
import achieverRoutes from '../routes/achieverRoutes.js';
import mediaRoutes from '../routes/mediaRoutes.js';
import submissionRoutes from '../routes/submissionRoutes.js';
import teacherAuthRoutes from '../routes/teacherAuthRoutes.js';
import memoryCache from '../utils/cache.js';

const STUDENT_A = '507f1f77bcf86cd799439011';
const TEACHER_A = '507f1f77bcf86cd799439021';
const TEACHER_B = '507f1f77bcf86cd799439022';
const QUIZ_ID = '507f1f77bcf86cd799439031';
const VIDEO_ID = '507f1f77bcf86cd799439041';
const ACHIEVER_ID = '507f1f77bcf86cd799439051';

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use('/api/quiz', quizRoutes);
  app.use('/api/video', videoRoutes);
  app.use('/api/achievers', achieverRoutes);
  app.use('/api/media', mediaRoutes);
  app.use('/api/teacher', teacherAuthRoutes);
  app.use('/api', submissionRoutes);
  return app;
};

describe('Task 8 — Access Control & Ownership Authorization', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    memoryCache.flush();
  });

  it('blocks a student from calling any teacher route (403)', async () => {
    const app = buildApp();
    const studentToken = generateToken(STUDENT_A, 'student', 0);
    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ _id: STUDENT_A, role: 'student', tokenVersion: 0 }) }),
    });

    const resQuiz = await request(app)
      .post('/api/quiz/create')
      .set('Cookie', `karni_token=${studentToken}`)
      .send({ title: 'Test', subject: 'Math', questions: [] });
    expect(resQuiz.status).toBe(403);

    const resStudents = await request(app)
      .get('/api/teacher/students')
      .set('Cookie', `karni_token=${studentToken}`);
    expect(resStudents.status).toBe(403);

    const resDelVid = await request(app)
      .delete(`/api/video/${VIDEO_ID}`)
      .set('Cookie', `karni_token=${studentToken}`);
    expect(resDelVid.status).toBe(403);
  });

  it('blocks Teacher B from modifying/deleting Teacher A quiz, video, and achiever (returns 404)', async () => {
    const app = buildApp();
    const teacherBToken = generateToken(TEACHER_B, 'teacher', 0);
    vi.spyOn(Teacher, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ _id: TEACHER_B, role: 'teacher', isAdmin: false, tokenVersion: 0 }) }),
    });

    vi.spyOn(Quiz, 'findById').mockResolvedValue({ _id: QUIZ_ID, teacherId: TEACHER_A });
    const quizRes = await request(app)
      .put(`/api/quiz/${QUIZ_ID}`)
      .set('Cookie', `karni_token=${teacherBToken}`)
      .send({ title: 'Hijacked' });
    expect(quizRes.status).toBe(404);

    vi.spyOn(Video, 'findById').mockResolvedValue({ _id: VIDEO_ID, teacherId: TEACHER_A });
    const videoRes = await request(app)
      .delete(`/api/video/${VIDEO_ID}`)
      .set('Cookie', `karni_token=${teacherBToken}`);
    expect(videoRes.status).toBe(404);

    vi.spyOn(Achiever, 'findById').mockResolvedValue({ _id: ACHIEVER_ID, createdBy: TEACHER_A });
    const achRes = await request(app)
      .put(`/api/achievers/${ACHIEVER_ID}`)
      .set('Cookie', `karni_token=${teacherBToken}`)
      .send({ name: 'Hijacked' });
    expect(achRes.status).toBe(404);
  });

  it('scopes /api/student/submissions strictly to authenticated req.user.id', async () => {
    const app = buildApp();
    const studentToken = generateToken(STUDENT_A, 'student', 0);
    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ _id: STUDENT_A, role: 'student', tokenVersion: 0 }) }),
    });

    const findSpy = vi.spyOn(Submission, 'find').mockReturnValue({
      sort: () => ({
        skip: () => ({
          limit: () => ({
            lean: async () => [],
          }),
        }),
      }),
    });
    vi.spyOn(Submission, 'countDocuments').mockResolvedValue(0);

    const res = await request(app)
      .get('/api/student/submissions')
      .set('Cookie', `karni_token=${studentToken}`);
    expect(res.status).toBe(200);
    expect(findSpy).toHaveBeenCalledWith({ studentId: STUDENT_A });
  });

  it('rejects unauthenticated requests to media and leaderboard with 401', async () => {
    const app = buildApp();
    const mediaRes = await request(app).get(`/api/media/student/${STUDENT_A}`);
    expect(mediaRes.status).toBe(401);

    const lbRes = await request(app).get(`/api/submissions/leaderboard/${QUIZ_ID}`);
    expect(lbRes.status).toBe(401);
  });

  it('never leaks correctAnswer to student before submission across getQuizById and startQuizAttempt', async () => {
    const app = buildApp();
    const studentToken = generateToken(STUDENT_A, 'student', 0);

    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ _id: STUDENT_A, role: 'student', className: 'Class 10', tokenVersion: 0 }) }),
    });
    vi.spyOn(Quiz, 'findById').mockReturnValue({
      lean: async () => ({
        _id: QUIZ_ID,
        isPublished: true,
        classGroup: 'All',
        questions: [
          {
            _id: '507f1f77bcf86cd799439099',
            questionText: 'Capital of France?',
            type: 'mcq',
            options: ['Paris', 'Rome'],
            correctAnswer: 'Paris',
            marks: 1,
          },
        ],
      }),
    });
    vi.spyOn(Submission, 'findOne').mockReturnValue({
      select: () => ({ lean: async () => null }),
    });
    vi.spyOn(Attempt, 'findOne').mockReturnValue({
      lean: async () => ({
        _id: '507f1f77bcf86cd799439088',
        status: 'in_progress',
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + 60000),
      }),
    });

    const getRes = await request(app)
      .get(`/api/quiz/${QUIZ_ID}`)
      .set('Cookie', `karni_token=${studentToken}`);
    expect(getRes.status).toBe(200);
    expect(JSON.stringify(getRes.body)).not.toContain('correctAnswer');

    const startRes = await request(app)
      .post(`/api/quiz/${QUIZ_ID}/start`)
      .set('Cookie', `karni_token=${studentToken}`);
    expect(startRes.status).toBe(200);
    expect(JSON.stringify(startRes.body)).not.toContain('correctAnswer');
  });
});
