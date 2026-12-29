import { describe, it, expect, vi, afterEach } from 'vitest';
import Attempt from '../models/Attempt.js';
import Submission from '../models/Submission.js';
import Quiz from '../models/Quiz.js';
import Student from '../models/Student.js';
import memoryCache from '../utils/cache.js';
import {
  isQuizAccessibleToClass,
  stripQuestionsPreStart,
  stripQuestionsForAttempt,
  evaluateQuizAnswers,
} from '../utils/quizAccessHelper.js';
import {
  startQuizAttempt,
  recordQuizViolation,
  submitQuiz,
} from '../controllers/submissionController.js';

const mockRes = () => {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
};

describe('Task 4 — Server-Authoritative Exam Integrity', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    memoryCache.flush();
    delete process.env.QUIZ_MAX_VIOLATIONS;
    delete process.env.AUTO_SCORE_EXPIRED_SUBMISSIONS;
  });

  it('defines unique compound indexes on (quizId, studentId) for Attempt and Submission', () => {
    const attemptIndexes = Attempt.schema.indexes();
    const submissionIndexes = Submission.schema.indexes();

    expect(
      attemptIndexes.some(([fields, opts]) => fields.quizId === 1 && fields.studentId === 1 && opts?.unique === true)
    ).toBe(true);
    expect(
      submissionIndexes.some(([fields, opts]) => fields.quizId === 1 && fields.studentId === 1 && opts?.unique === true)
    ).toBe(true);
  });

  it('enforces classGroup access control and strips sensitive question fields before/during attempt', () => {
    expect(isQuizAccessibleToClass('All', '10th')).toBe(true);
    expect(isQuizAccessibleToClass('Batch-A', 'batch-a')).toBe(true);
    expect(isQuizAccessibleToClass('Batch-A', 'Batch-B')).toBe(false);

    const rawQuestions = [
      {
        _id: '507f1f77bcf86cd799439021',
        questionText: '2 + 2 = ?',
        type: 'mcq',
        options: ['3', '4', '5'],
        correctAnswer: '4',
        marks: 2,
        negativeMarks: 0.5,
      },
    ];

    const pre = stripQuestionsPreStart(rawQuestions);
    expect(pre[0].questionText).toBeUndefined();
    expect(pre[0].options).toBeUndefined();
    expect(pre[0].correctAnswer).toBeUndefined();
    expect(pre[0].marks).toBe(2);

    const active = stripQuestionsForAttempt(rawQuestions);
    expect(active[0].questionText).toBe('2 + 2 = ?');
    expect(active[0].options).toEqual(['3', '4', '5']);
    expect(active[0].correctAnswer).toBeUndefined();
  });

  it('rejects answers referencing non-quiz questions or invalid MCQ options (treated unanswered)', () => {
    const qId = '507f1f77bcf86cd799439021';
    const quiz = {
      questions: [
        { _id: qId, type: 'mcq', options: ['A', 'B'], correctAnswer: 'A', marks: 4, negativeMarks: 1 },
      ],
    };

    expect(() =>
      evaluateQuizAnswers(quiz, [{ questionId: '507f1f77bcf86cd799439099', answerGiven: 'A' }])
    ).toThrow(/invalid question/i);

    // Manipulated option not in list -> treated as unanswered (0 marks, 0 penalty)
    const { calculatedScore, evaluatedAnswers } = evaluateQuizAnswers(quiz, [
      { questionId: qId, answerGiven: 'FAKE_OPTION' },
    ]);
    expect(evaluatedAnswers[0].answerGiven).toBe('');
    expect(calculatedScore).toBe(0);
  });

  it('computes timeTaken server-side and ignores client timeTaken / disqualified spoofing', async () => {
    const qId = '507f1f77bcf86cd799439021';
    const quizId = '507f1f77bcf86cd799439010';
    const studentId = '507f1f77bcf86cd799439011';

    vi.spyOn(Quiz, 'findById').mockReturnValue({
      lean: async () => ({
        _id: quizId,
        isPublished: true,
        classGroup: 'All',
        totalMarks: 4,
        questions: [{ _id: qId, type: 'mcq', options: ['A', 'B'], correctAnswer: 'A', marks: 4, negativeMarks: 1 }],
      }),
    });
    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ className: 'All' }) }),
    });

    const saveAttempt = vi.fn(async () => ({}));
    vi.spyOn(Attempt, 'findOne').mockResolvedValue({
      _id: '507f1f77bcf86cd799439030',
      quizId,
      studentId,
      startedAt: new Date(Date.now() - 45 * 1000),
      expiresAt: new Date(Date.now() + 300 * 1000),
      status: 'in_progress',
      save: saveAttempt,
    });

    const createSubSpy = vi.spyOn(Submission, 'create').mockImplementation(async (doc) => ({
      ...doc,
      _id: '507f1f77bcf86cd799439040',
    }));

    const req = {
      params: { id: quizId },
      user: { id: studentId },
      body: {
        answers: [{ questionId: qId, answerGiven: 'A' }],
        timeTaken: -99999,
        disqualified: true,
      },
    };
    const res = mockRes();

    await submitQuiz(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    const createdDoc = createSubSpy.mock.calls[0][0];
    expect(createdDoc.timeTaken).toBeGreaterThanOrEqual(44);
    expect(createdDoc.timeTaken).toBeLessThan(120);
    expect(createdDoc.disqualified).toBe(false);
    expect(createdDoc.score).toBe(4);
    expect(saveAttempt).toHaveBeenCalled();
  });

  it('rejects submissions after expiresAt + grace window', async () => {
    const quizId = '507f1f77bcf86cd799439010';
    const studentId = '507f1f77bcf86cd799439011';

    vi.spyOn(Quiz, 'findById').mockReturnValue({
      lean: async () => ({ _id: quizId, isPublished: true, classGroup: 'All', questions: [] }),
    });
    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ className: 'All' }) }),
    });
    vi.spyOn(Attempt, 'findOne').mockResolvedValue({
      startedAt: new Date(Date.now() - 600 * 1000),
      expiresAt: new Date(Date.now() - 60 * 1000),
      status: 'in_progress',
    });

    const req = { params: { id: quizId }, user: { id: studentId }, body: { answers: [] } };
    const res = mockRes();

    await submitQuiz(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('returns 409 on duplicate-key E11000 race condition during submit', async () => {
    const qId = '507f1f77bcf86cd799439021';
    const quizId = '507f1f77bcf86cd799439010';
    const studentId = '507f1f77bcf86cd799439011';

    vi.spyOn(Quiz, 'findById').mockReturnValue({
      lean: async () => ({
        _id: quizId,
        isPublished: true,
        classGroup: 'All',
        totalMarks: 1,
        questions: [{ _id: qId, type: 'mcq', options: ['1'], correctAnswer: '1', marks: 1 }],
      }),
    });
    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ className: 'All' }) }),
    });
    vi.spyOn(Attempt, 'findOne').mockResolvedValue({
      startedAt: new Date(Date.now() - 10 * 1000),
      expiresAt: new Date(Date.now() + 300 * 1000),
      status: 'in_progress',
      save: vi.fn(),
    });
    vi.spyOn(Submission, 'create').mockRejectedValue(Object.assign(new Error('dup'), { code: 11000 }));
    vi.spyOn(Submission, 'findOne').mockReturnValue({
      lean: async () => ({ _id: '507f1f77bcf86cd799439040', score: 1 }),
    });

    const req = { params: { id: quizId }, user: { id: studentId }, body: { answers: [] } };
    const res = mockRes();

    await submitQuiz(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotent: true,
        submissionId: '507f1f77bcf86cd799439040',
      })
    );
  });

  it('disqualifies on the first violation by default when QUIZ_MAX_VIOLATIONS is unset', async () => {
    delete process.env.QUIZ_MAX_VIOLATIONS;
    const quizId = '507f1f77bcf86cd799439010';
    const studentId = '507f1f77bcf86cd799439011';

    const saveAttempt = vi.fn();
    vi.spyOn(Attempt, 'findOneAndUpdate').mockResolvedValueOnce({
      violationsCount: 1,
      status: 'in_progress',
      startedAt: new Date(Date.now() - 10 * 1000),
      save: saveAttempt,
    });
    vi.spyOn(Quiz, 'findById').mockReturnValue({
      lean: async () => ({ _id: quizId, totalMarks: 1, questions: [] }),
    });
    vi.spyOn(Submission, 'findOne').mockReturnValue({ lean: async () => null });
    vi.spyOn(Submission, 'create').mockImplementation(async (doc) => ({ ...doc, _id: 'sub-default' }));

    const res = mockRes();
    await recordQuizViolation({ params: { id: quizId }, user: { id: studentId }, body: {} }, res);
    expect(saveAttempt).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        disqualified: true,
        violationsCount: 1,
        maxViolations: 1,
        submission: expect.objectContaining({ disqualified: true }),
      })
    );
  });

  it('tracks violations server-side and disqualifies at QUIZ_MAX_VIOLATIONS', async () => {
    process.env.QUIZ_MAX_VIOLATIONS = '2';
    const quizId = '507f1f77bcf86cd799439010';
    const studentId = '507f1f77bcf86cd799439011';

    const saveAttempt = vi.fn();
    vi.spyOn(Attempt, 'findOneAndUpdate')
      .mockResolvedValueOnce({ violationsCount: 1, status: 'in_progress', save: saveAttempt })
      .mockResolvedValueOnce({
        violationsCount: 2,
        status: 'in_progress',
        startedAt: new Date(Date.now() - 20 * 1000),
        save: saveAttempt,
      });

    const res1 = mockRes();
    await recordQuizViolation({ params: { id: quizId }, user: { id: studentId }, body: {} }, res1);
    expect(res1.json).toHaveBeenCalledWith(
      expect.objectContaining({ disqualified: false, remainingWarnings: 1 })
    );

    vi.spyOn(Quiz, 'findById').mockReturnValue({
      lean: async () => ({ _id: quizId, totalMarks: 1, questions: [] }),
    });
    vi.spyOn(Submission, 'findOne').mockReturnValue({ lean: async () => null });
    vi.spyOn(Submission, 'create').mockImplementation(async (doc) => ({ ...doc, _id: 'sub1' }));

    const res2 = mockRes();
    await recordQuizViolation({ params: { id: quizId }, user: { id: studentId }, body: {} }, res2);
    expect(res2.json).toHaveBeenCalledWith(
      expect.objectContaining({
        disqualified: true,
        submission: expect.objectContaining({ disqualified: true }),
      })
    );
  });

  it('startQuizAttempt is idempotent and returns existing active attempt', async () => {
    const quizId = '507f1f77bcf86cd799439010';
    const studentId = '507f1f77bcf86cd799439011';

    vi.spyOn(Quiz, 'findById').mockReturnValue({
      lean: async () => ({
        _id: quizId,
        isPublished: true,
        classGroup: 'All',
        questions: [{ _id: 'q1', questionText: 'Q', options: ['A'], correctAnswer: 'A', marks: 1 }],
      }),
    });
    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({ lean: async () => ({ className: 'All' }) }),
    });
    vi.spyOn(Submission, 'findOne').mockReturnValue({
      select: () => ({ lean: async () => null }),
    });
    const existingAttempt = {
      _id: 'att1',
      status: 'in_progress',
      startedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    };
    vi.spyOn(Attempt, 'findOne').mockReturnValue({
      lean: async () => existingAttempt,
    });

    const res = mockRes();
    await startQuizAttempt({ params: { id: quizId }, user: { id: studentId } }, res);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        attempt: existingAttempt,
        questions: [expect.objectContaining({ _id: 'q1', questionText: 'Q' })],
      })
    );
    expect(res.json.mock.calls[0][0].questions[0].correctAnswer).toBeUndefined();
  });
});
