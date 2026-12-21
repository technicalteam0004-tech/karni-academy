import { describe, it, expect, vi, afterEach } from 'vitest';
import { mongoSanitizeMiddleware, validateObjectIdParam } from '../middleware/sanitizeMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  quizCreateBodySchema,
  achieverUpdateBodySchema,
  videoUploadBodySchema,
} from '../validators/schemas.js';
import { extractYoutubeId, uploadVideo } from '../controllers/videoController.js';
import { updateAchiever } from '../controllers/achieverController.js';
import Achiever from '../models/Achiever.js';
import Video from '../models/Video.js';

const mockRes = () => {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
};

describe('Task 5 — Input Validation, Injection Defence & Mass Assignment', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('strips $-operators, dot keys, and __proto__ recursively via mongoSanitizeMiddleware', () => {
    const req = {
      body: { cardNo: { $ne: '' }, 'nested.key': 'x', safe: 'ok' },
      query: { $where: '1==1', subject: 'Math' },
      params: { id: '507f1f77bcf86cd799439011' },
    };
    const next = vi.fn();

    mongoSanitizeMiddleware(req, {}, next);

    expect(req.body.cardNo.$ne).toBeUndefined();
    expect(req.body['nested.key']).toBeUndefined();
    expect(req.body.safe).toBe('ok');
    expect(req.query.$where).toBeUndefined();
    expect(req.query.subject).toBe('Math');
    expect(next).toHaveBeenCalled();
  });

  it('rejects invalid ObjectId params with 400', () => {
    const mw = validateObjectIdParam('id');
    const res = mockRes();
    const next = vi.fn();

    mw({ params: { id: 'not-an-objectid' } }, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();

    mw({ params: { id: '507f1f77bcf86cd799439011' } }, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('strict Zod schemas reject unknown keys, invalid MCQ answers, and negativeMarks > marks', () => {
    const mw = validate({ body: quizCreateBodySchema });
    const next = vi.fn();

    const resUnknown = mockRes();
    mw(
      {
        body: {
          title: 'T',
          subject: 'Math',
          teacherId: 'hijack',
          questions: [
            { questionText: 'Q1', type: 'mcq', options: ['1', '2'], correctAnswer: '1', marks: 1 },
          ],
        },
      },
      resUnknown,
      next
    );
    expect(resUnknown.status).toHaveBeenCalledWith(400);

    const resBadMcq = mockRes();
    mw(
      {
        body: {
          title: 'T',
          subject: 'Math',
          questions: [
            { questionText: 'Q1', type: 'mcq', options: ['1', '2'], correctAnswer: '999', marks: 1 },
          ],
        },
      },
      resBadMcq,
      next
    );
    expect(resBadMcq.status).toHaveBeenCalledWith(400);

    const resBadNeg = mockRes();
    mw(
      {
        body: {
          title: 'T',
          subject: 'Math',
          questions: [
            { questionText: 'Q1', type: 'mcq', options: ['1', '2'], correctAnswer: '1', marks: 1, negativeMarks: 5 },
          ],
        },
      },
      resBadNeg,
      next
    );
    expect(resBadNeg.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('strictly parses YouTube URLs by allow-listed host + 11-char ID and ignores customThumbnail', async () => {
    expect(extractYoutubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeId('https://evil.com/watch?v=dQw4w9WgXcQ')).toBe('');
    expect(extractYoutubeId('javascript:alert(1)')).toBe('');

    const parsedStrict = videoUploadBodySchema.safeParse({
      title: 'Vid',
      subject: 'Physics',
      youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      customThumbnail: 'https://evil.com/track.png',
    });
    expect(parsedStrict.success).toBe(false);

    const createSpy = vi.spyOn(Video, 'create').mockImplementation(async (doc) => doc);
    const res = mockRes();
    await uploadVideo(
      {
        user: { id: '507f1f77bcf86cd799439012' },
        body: {
          title: 'Vid',
          subject: 'Physics',
          youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          customThumbnail: 'https://evil.com/track.png',
        },
      },
      res
    );
    expect(createSpy.mock.calls[0][0].thumbnailUrl).toBe(
      'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
    );
  });

  it('blocks studentId/createdBy mass assignment on achiever update', async () => {
    expect(
      achieverUpdateBodySchema.safeParse({ name: 'Alice', studentId: '507f1f77bcf86cd799439011' }).success
    ).toBe(false);

    vi.spyOn(Achiever, 'findById').mockResolvedValue({ _id: 'ach1', createdBy: '507f1f77bcf86cd799439012' });
    const updateSpy = vi.spyOn(Achiever, 'findByIdAndUpdate').mockReturnValue({
      lean: async () => ({ _id: 'ach1', name: 'Alice Updated' }),
    });

    const res = mockRes();
    const next = vi.fn();
    await updateAchiever(
      {
        params: { id: 'ach1' },
        user: { id: '507f1f77bcf86cd799439012', isAdmin: false },
        body: { name: 'Alice Updated', studentId: 'hijack', createdBy: 'hijack' },
      },
      res,
      next
    );

    const setPayload = updateSpy.mock.calls[0][1].$set;
    expect(setPayload).toEqual({ name: 'Alice Updated' });
    expect(setPayload.studentId).toBeUndefined();
    expect(setPayload.createdBy).toBeUndefined();
  });
});
