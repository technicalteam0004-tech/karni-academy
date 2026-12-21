import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { validateImageUploadValue, processUploadedAvatar } from '../utils/mediaHelper.js';
import { getLeaderboard } from '../controllers/submissionController.js';
import mediaRoutes from '../routes/mediaRoutes.js';
import Student from '../models/Student.js';
import Quiz from '../models/Quiz.js';
import Submission from '../models/Submission.js';
import generateToken from '../utils/generateToken.js';
import memoryCache from '../utils/cache.js';

// Valid 1x1 transparent PNG
const MINI_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const MINI_PNG_DATA_URL = `data:image/png;base64,${MINI_PNG_BASE64}`;

describe('Task 6 — Media Hardening, sharp Re-encoding & PII Minimization', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    memoryCache.flush();
  });

  it('rejects http(s) URLs, /api/media paths, SVG, and spoofed files in validateImageUploadValue', () => {
    expect(validateImageUploadValue(undefined).omit).toBe(true);
    expect(validateImageUploadValue('').normalizedEmpty).toBe(true);
    expect(validateImageUploadValue('https://evil.com/tracker.png').valid).toBe(false);
    expect(validateImageUploadValue('/api/media/student/123').valid).toBe(false);
    expect(validateImageUploadValue('data:image/svg+xml;base64,PHN2Zz4=').valid).toBe(false);
    expect(
      validateImageUploadValue('data:image/png;base64,PGh0bWw+PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0PjwvaHRtbD4=').valid
    ).toBe(false);
    expect(validateImageUploadValue(MINI_PNG_DATA_URL).valid).toBe(true);
  });

  it('re-encodes uploaded avatars to 256x256 WebP using sharp, stripping polyglot payloads', async () => {
    const polyglotBuf = Buffer.concat([
      Buffer.from(MINI_PNG_BASE64, 'base64'),
      Buffer.from('<script>evil()</script>'),
    ]);
    const polyglotUrl = `data:image/png;base64,${polyglotBuf.toString('base64')}`;

    const processed = await processUploadedAvatar(polyglotUrl);
    expect(processed.valid).toBe(true);
    expect(processed.dataUrl.startsWith('data:image/webp;base64,')).toBe(true);
    const decoded = Buffer.from(processed.dataUrl.split(',')[1], 'base64').toString('utf8');
    expect(decoded).not.toContain('<script>');
  });

  it('requires auth on /api/media, blocks external redirects, and sends private sandbox CSP headers', async () => {
    const app = express();
    app.use('/api/media', mediaRoutes);

    const unauthRes = await request(app).get('/api/media/student/507f1f77bcf86cd799439011');
    expect(unauthRes.status).toBe(401);

    const studentId = '507f1f77bcf86cd799439011';
    const token = generateToken(studentId, 'student', 0);

    vi.spyOn(Student, 'findById')
      .mockReturnValueOnce({
        select: () => ({ lean: async () => ({ _id: studentId, role: 'student', tokenVersion: 0 }) }),
      })
      .mockReturnValueOnce({
        select: () => ({ lean: async () => ({ profilePicUrl: 'https://evil.com/phish', updatedAt: new Date() }) }),
      })
      .mockReturnValueOnce({
        select: () => ({ lean: async () => ({ _id: studentId, role: 'student', tokenVersion: 0 }) }),
      })
      .mockReturnValueOnce({
        select: () => ({ lean: async () => ({ profilePicUrl: MINI_PNG_DATA_URL, updatedAt: new Date() }) }),
      });

    const redirectAttemptRes = await request(app)
      .get(`/api/media/student/${studentId}`)
      .set('Cookie', `karni_token=${token}`);
    expect(redirectAttemptRes.status).toBe(404);

    const validRes = await request(app)
      .get(`/api/media/student/${studentId}`)
      .set('Cookie', `karni_token=${token}`);
    expect(validRes.status).toBe(200);
    expect(validRes.headers['cache-control']).toBe('private, max-age=3600');
    expect(validRes.headers['content-disposition']).toBe('inline; filename="avatar"');
    expect(validRes.headers['content-security-policy']).toBe("default-src 'none'; sandbox");
    expect(validRes.headers['x-content-type-options']).toBe('nosniff');
  });

  it('masks student names and strips rollNo on student leaderboard queries', async () => {
    const quizId = '507f1f77bcf86cd799439055';
    vi.spyOn(Quiz, 'findById').mockReturnValue({
      lean: async () => ({ _id: quizId, isPublished: true, classGroup: 'All', questions: [] }),
    });
    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ className: 'Class 10' }) }),
    });

    const aggSpy = vi.spyOn(Submission, 'aggregate').mockResolvedValue([
      {
        _id: 'sub1',
        score: 90,
        studentId: { _id: 'stu1', name: 'Komal Prajapati', className: 'Class 10' },
        quizId: { _id: quizId, isPublished: true },
      },
    ]);
    vi.spyOn(Submission, 'countDocuments').mockResolvedValue(1);

    const headers = {};
    const res = {
      status: vi.fn(() => res),
      json: vi.fn(() => res),
      type: vi.fn(() => res),
      send: vi.fn(() => res),
      setHeader: (k, v) => {
        headers[k] = v;
      },
    };

    const next = vi.fn((err) => {
      throw err;
    });
    await getLeaderboard(
      { params: { quizId }, query: { page: '1', limit: '500' }, headers: {}, user: { id: 'stu2', role: 'student' } },
      res,
      next
    );

    const pipeline = aggSpy.mock.calls[0][0];
    expect(pipeline.some((stage) => stage.$limit === 100)).toBe(true);
    const items = JSON.parse(res.send.mock.calls[0][0]);
    expect(items[0].studentId.rollNo).toBeUndefined();
    expect(items[0].studentId.name).toBe('K*** P.');
    expect(headers['X-Total-Count']).toBe('1');
  });
});
