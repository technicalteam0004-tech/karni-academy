import mongoose from 'mongoose';
import Submission from '../models/Submission.js';
import Attempt from '../models/Attempt.js';
import Quiz from '../models/Quiz.js';
import Student from '../models/Student.js';
import memoryCache from '../utils/cache.js';
import { singleFlight, staleWhileRevalidate } from '../utils/singleFlight.js';
import { buildPreSerializedPayload, sendPreSerializedJson } from '../utils/httpCacheHelper.js';
import { parsePagination, setPaginationHeaders } from '../utils/paginationHelper.js';
import { recordAuditEvent } from '../utils/auditLogger.js';
import { getOrLoadQuizBundle } from './quizController.js';
import {
  isQuizAccessibleToClass,
  evaluateQuizAnswers,
} from '../utils/quizAccessHelper.js';

const EXPIRY_GRACE_MS = 10 * 1000;
const INVALIDATE_DEBOUNCE_MS = 2000;
const pendingInvalidations = new Map();

const withMaxTime = (query, ms = 8000) =>
  typeof query?.maxTimeMS === 'function' ? query.maxTimeMS(ms) : query;

const maskDisplayName = (fullName) => {
  const parts = String(fullName || 'Student').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S***';
  const first = parts[0];
  const maskedFirst = first.length > 1 ? `${first[0]}***` : `${first}***`;
  if (parts.length === 1) return maskedFirst;
  const lastInitial = parts[parts.length - 1][0];
  return `${maskedFirst} ${lastInitial}.`;
};

const flushSubmissionCachesImmediate = () => {
  memoryCache.delByPrefix('submissions:');
  memoryCache.delByPrefix('quiz:');
  memoryCache.delByPrefix('teacher:');
  memoryCache.delByPrefix('home:');
};

/**
 * Debounces submission cache invalidation per quiz (max once per 2s) so 100 simultaneous
 * submissions do not stampede leaderboard/results queries on MongoDB Atlas M0.
 */
const scheduleSubmissionCacheInvalidation = (quizId) => {
  const key = String(quizId || 'all');
  if (pendingInvalidations.has(key)) return;
  const timer = setTimeout(() => {
    pendingInvalidations.delete(key);
    flushSubmissionCachesImmediate();
  }, INVALIDATE_DEBOUNCE_MS);
  timer.unref();
  pendingInvalidations.set(key, timer);
};

// @desc    Start or resume a server-authoritative quiz attempt (Student)
// @route   POST /api/quiz/:id/start
// @access  Student
export const startQuizAttempt = async (req, res, next) => {
  try {
    const quizId = req.params.id;
    const studentId = req.user.id;

    const [bundle, studentDoc, existingSubmission] = await Promise.all([
      getOrLoadQuizBundle(quizId),
      withMaxTime(Student.findById(studentId).select('className'), 8000).lean(),
      withMaxTime(
        Submission.findOne({ quizId, studentId }).select('_id score totalMarks timeTaken disqualified'),
        8000
      ).lean(),
    ]);

    if (!bundle) {
      return res.status(404).json({ message: 'Quiz not found' });
    }
    const quiz = bundle.quizMeta;
    if (!quiz.isPublished) {
      return res.status(403).json({ message: 'Cannot start an unpublished quiz' });
    }
    if (!isQuizAccessibleToClass(quiz.classGroup, studentDoc?.className)) {
      return res.status(403).json({ message: 'This quiz is not assigned to your class' });
    }
    if (existingSubmission) {
      return res.status(409).json({
        message: 'You have already submitted this quiz.',
        submissionId: existingSubmission._id,
        submission: existingSubmission,
      });
    }

    const nowMs = Date.now();
    if (quiz.deadline && nowMs > new Date(quiz.deadline).getTime()) {
      return res.status(400).json({ message: 'The deadline for this quiz has passed.' });
    }

    let attempt = await withMaxTime(Attempt.findOne({ quizId, studentId }), 8000).lean();
    if (attempt) {
      if (attempt.status === 'disqualified') {
        return res.status(403).json({ message: 'Your attempt was disqualified due to exam rule violations.' });
      }
      if (attempt.status === 'completed') {
        return res.status(409).json({ message: 'You have already completed this quiz.' });
      }
      return res.json({
        attempt,
        serverTime: new Date().toISOString(),
        questions: bundle.attemptQuestions,
      });
    }

    const isPerQ = quiz.timerMode === 'perQuestion' || quiz.timerMode === 'perQuestionWithPrevious';
    const perQSecs = Number(quiz.timePerQuestion) || 60;
    const durationSecs = isPerQ
      ? (bundle.totalQuestions || 1) * perQSecs
      : quiz.timeLimit && quiz.timeLimit > 0
      ? Number(quiz.timeLimit) * 60
      : (bundle.totalQuestions || 1) * 60;

    const rawEndMs = nowMs + durationSecs * 1000;
    const cappedEndMs = quiz.deadline ? Math.min(rawEndMs, new Date(quiz.deadline).getTime()) : rawEndMs;

    try {
      const created = await Attempt.create({
        quizId,
        studentId,
        startedAt: new Date(nowMs),
        expiresAt: new Date(cappedEndMs),
        status: 'in_progress',
        violationsCount: 0,
      });
      attempt = created.toObject();
    } catch (err) {
      if (err.code === 11000) {
        attempt = await withMaxTime(Attempt.findOne({ quizId, studentId }), 8000).lean();
      } else {
        throw err;
      }
    }

    return res.status(201).json({
      attempt,
      serverTime: new Date().toISOString(),
      questions: bundle.attemptQuestions,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Record an exam integrity violation (tab switch / blur) server-side (Student)
// @route   POST /api/quiz/:id/violation
// @access  Student
export const recordQuizViolation = async (req, res, next) => {
  try {
    const quizId = req.params.id;
    const studentId = req.user.id;
    const maxViolations = Math.max(1, Number(process.env.QUIZ_MAX_VIOLATIONS || 3));

    const attempt = await withMaxTime(
      Attempt.findOneAndUpdate(
        { quizId, studentId, status: 'in_progress' },
        { $inc: { violationsCount: 1 } },
        { new: true }
      ),
      8000
    );

    if (!attempt) {
      return res.status(404).json({ message: 'No active quiz attempt found' });
    }

    if (attempt.violationsCount < maxViolations) {
      await recordAuditEvent({
        req,
        action: 'quiz_violation',
        targetType: 'quiz',
        targetId: quizId,
        outcome: 'blocked',
      });
      return res.json({
        disqualified: false,
        violationsCount: attempt.violationsCount,
        maxViolations,
        remainingWarnings: maxViolations - attempt.violationsCount,
      });
    }

    attempt.status = 'disqualified';
    await attempt.save();

    const bundle = await getOrLoadQuizBundle(quizId);
    if (!bundle) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    const existingSub = await withMaxTime(Submission.findOne({ quizId, studentId }), 8000).lean();
    if (existingSub) {
      return res.json({
        disqualified: true,
        violationsCount: attempt.violationsCount,
        maxViolations,
        submission: existingSub,
      });
    }

    const { calculatedScore, evaluatedAnswers } = evaluateQuizAnswers(bundle, req.body?.answers || []);
    const serverTimeTaken = Math.max(
      0,
      Math.round((Date.now() - new Date(attempt.startedAt).getTime()) / 1000)
    );

    let submission;
    try {
      submission = await Submission.create({
        quizId,
        studentId,
        answers: evaluatedAnswers,
        score: calculatedScore,
        totalMarks: bundle.quizMeta.totalMarks || 0,
        timeTaken: serverTimeTaken,
        disqualified: true,
      });
    } catch (err) {
      if (err.code === 11000) {
        submission = await withMaxTime(Submission.findOne({ quizId, studentId }), 8000).lean();
      } else {
        throw err;
      }
    }

    scheduleSubmissionCacheInvalidation(quizId);
    await recordAuditEvent({
      req,
      action: 'quiz_disqualified',
      targetType: 'quiz',
      targetId: quizId,
      outcome: 'blocked',
    });

    return res.json({
      disqualified: true,
      violationsCount: attempt.violationsCount,
      maxViolations,
      submission,
    });
  } catch (error) {
    if (error?.statusCode && error.statusCode < 500) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    return next(error);
  }
};

// @desc    Submit quiz answers (Student) — single cached-quiz lookup + idempotent E11000 write
// @route   POST /api/quiz/:id/submit
// @access  Student
export const submitQuiz = async (req, res, next) => {
  try {
    const quizId = req.params.id;
    const studentId = req.user.id;
    const { answers } = req.body;
    const rawIdemKey = typeof req.get === 'function' ? req.get('idempotency-key') : req.headers?.['idempotency-key'];
    const idempotencyKey = typeof rawIdemKey === 'string' && rawIdemKey.trim()
      ? rawIdemKey.trim().slice(0, 100)
      : undefined;

    const [bundle, studentDoc, attempt] = await Promise.all([
      getOrLoadQuizBundle(quizId),
      withMaxTime(Student.findById(studentId).select('className'), 8000).lean(),
      withMaxTime(Attempt.findOne({ quizId, studentId }), 8000),
    ]);

    if (!bundle) {
      return res.status(404).json({ message: 'Quiz not found' });
    }
    const quiz = bundle.quizMeta;
    if (!quiz.isPublished) {
      return res.status(400).json({ message: 'Cannot submit to an unpublished quiz' });
    }
    if (!isQuizAccessibleToClass(quiz.classGroup, studentDoc?.className)) {
      return res.status(403).json({ message: 'This quiz is not assigned to your class' });
    }
    if (!attempt) {
      return res.status(400).json({ message: 'Quiz attempt was not started. Please start the quiz first.' });
    }
    if (attempt.status === 'disqualified') {
      return res.status(403).json({ message: 'Attempt was disqualified and cannot be submitted.' });
    }
    if (attempt.status === 'completed') {
      const existing = await withMaxTime(Submission.findOne({ quizId, studentId }), 8000).lean();
      if (existing) {
        return res.status(200).json({
          message: 'Your response has already been recorded.',
          idempotent: true,
          submissionId: existing._id,
          submission: existing,
        });
      }
      return res.status(409).json({ message: 'You have already submitted this quiz.' });
    }

    const nowMs = Date.now();
    const expiredAtMs = new Date(attempt.expiresAt).getTime();
    if (nowMs > expiredAtMs + EXPIRY_GRACE_MS && process.env.AUTO_SCORE_EXPIRED_SUBMISSIONS !== 'true') {
      return res.status(400).json({ message: 'Quiz time limit has expired.' });
    }

    const serverTimeTaken = Math.max(
      0,
      Math.round((nowMs - new Date(attempt.startedAt).getTime()) / 1000)
    );

    const { calculatedScore, evaluatedAnswers } = evaluateQuizAnswers(bundle, answers);

    let submission;
    try {
      const doc = {
        quizId,
        studentId,
        answers: evaluatedAnswers,
        score: calculatedScore,
        totalMarks: quiz.totalMarks || 0,
        timeTaken: serverTimeTaken,
        disqualified: false,
      };
      if (idempotencyKey) {
        doc.idempotencyKey = idempotencyKey;
      }
      submission = await Submission.create(doc);
    } catch (err) {
      if (err.code === 11000) {
        // Idempotent retry / concurrent double-submit: return 200 with existing recorded submission
        const existing = await withMaxTime(Submission.findOne({ quizId, studentId }), 8000).lean();
        return res.status(200).json({
          message: 'Your response has already been recorded.',
          idempotent: true,
          submissionId: existing?._id,
          submission: existing,
        });
      }
      throw err;
    }

    attempt.status = 'completed';
    await attempt.save();

    scheduleSubmissionCacheInvalidation(quizId);
    await recordAuditEvent({
      req,
      action: 'quiz_submitted',
      targetType: 'quiz',
      targetId: quizId,
      outcome: 'success',
    });

    return res.status(201).json({
      message: 'Your response has been submitted successfully!',
      submission,
    });
  } catch (error) {
    if (error?.statusCode && error.statusCode < 500) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    return next(error);
  }
};

// @desc    Get all student results for a specific quiz (Teacher — batched lookup, paginated)
// @route   GET /api/quiz/:id/results
// @access  Teacher
export const getTeacherQuizResults = async (req, res, next) => {
  try {
    const quizId = req.params.id;
    const quizDoc = await withMaxTime(
      Quiz.findById(quizId).select('title subject description totalMarks teacherId'),
      8000
    ).lean();
    if (!quizDoc || (!req.user.isAdmin && String(quizDoc.teacherId || '') !== String(req.user.id))) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    const { teacherId: _omitOwner, ...quiz } = quizDoc;
    const { page, limit, skip } = parsePagination(req.query, 50, 100);
    const cacheKey = `submissions:results:${quizId}:p${page}:l${limit}`;

    const cached = await staleWhileRevalidate(memoryCache, cacheKey, 15, 15, async () => {
      const [submissionsRaw, totalSubmissions] = await Promise.all([
        withMaxTime(
          Submission.find({ quizId })
            .sort({ score: -1, submittedAt: -1 })
            .skip(skip)
            .limit(limit),
          8000
        ).lean(),
        Submission.countDocuments({ quizId }),
      ]);

      const studentIds = Array.from(
        new Set(submissionsRaw.map((s) => (s.studentId ? String(s.studentId) : '')).filter(Boolean))
      );
      const students =
        studentIds.length > 0
          ? await withMaxTime(
              Student.find({ _id: mongoose.trusted({ $in: studentIds }) }).select('name rollNo mobileNo'),
              8000
            ).lean()
          : [];
      const studentMap = new Map(students.map((st) => [String(st._id), st]));

      const submissions = submissionsRaw.map((s) => ({
        ...s,
        studentId: s.studentId ? studentMap.get(String(s.studentId)) || s.studentId : null,
      }));

      const totalPages = Math.max(1, Math.ceil((totalSubmissions || 0) / limit));
      const payload = {
        quiz,
        totalSubmissions,
        page,
        limit,
        totalPages,
        submissions,
      };
      return {
        totalSubmissions,
        serialized: buildPreSerializedPayload(payload),
      };
    });

    setPaginationHeaders(res, { page, limit, total: cached.totalSubmissions });
    return sendPreSerializedJson(req, res, cached.serialized, {
      cacheControl: 'private, max-age=10',
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get current student's own submissions (paginated, single-flight cached)
// @route   GET /api/student/submissions
// @access  Student
export const getStudentSubmissions = async (req, res, next) => {
  try {
    const studentId = req.user.id;
    const { page, limit, skip } = parsePagination(req.query, 50, 100);
    const cacheKey = `submissions:student:${studentId}:p${page}:l${limit}`;

    const cached = await staleWhileRevalidate(memoryCache, cacheKey, 20, 20, async () => {
      const [subs, total] = await Promise.all([
        withMaxTime(
          Submission.find({ studentId })
            .sort({ submittedAt: -1 })
            .skip(skip)
            .limit(limit),
          8000
        ).lean(),
        Submission.countDocuments({ studentId }),
      ]);

      const quizIds = Array.from(
        new Set(subs.map((s) => (s.quizId ? String(s.quizId) : '')).filter(Boolean))
      );
      const quizzes =
        quizIds.length > 0
          ? await withMaxTime(
              Quiz.find({ _id: mongoose.trusted({ $in: quizIds }) }).select('title subject description totalMarks timeLimit'),
              8000
            ).lean()
          : [];
      const quizMap = new Map(quizzes.map((q) => [String(q._id), q]));

      const enriched = subs.map((s) => ({
        ...s,
        quizId: s.quizId ? quizMap.get(String(s.quizId)) || s.quizId : null,
      }));

      return {
        total,
        serialized: buildPreSerializedPayload(enriched),
      };
    });

    setPaginationHeaders(res, { page, limit, total: cached.total });
    return sendPreSerializedJson(req, res, cached.serialized, {
      cacheControl: 'private, max-age=10',
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Allow student retake by removing submission AND attempt (Teacher)
// @route   POST /api/submissions/:id/allow-retake
// @access  Teacher
export const allowRetake = async (req, res, next) => {
  try {
    const submissionId = req.params.id;
    const submission = await withMaxTime(Submission.findById(submissionId), 8000).lean();
    if (!submission) {
      return res.status(404).json({ message: 'Submission record not found' });
    }

    const quiz = await withMaxTime(Quiz.findById(submission.quizId).select('teacherId'), 8000).lean();
    if (!quiz || (!req.user.isAdmin && String(quiz.teacherId || '') !== String(req.user.id))) {
      return res.status(404).json({ message: 'Submission record not found' });
    }

    await Promise.all([
      Submission.deleteOne({ _id: submissionId }),
      Attempt.deleteOne({ quizId: submission.quizId, studentId: submission.studentId }),
    ]);

    flushSubmissionCachesImmediate();
    await recordAuditEvent({
      req,
      action: 'submission_allow_retake',
      targetType: 'submission',
      targetId: submissionId,
      outcome: 'success',
    });

    return res.json({ message: 'Retake allowed successfully. Student submission reset.' });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get leaderboard rankings via indexed aggregation + single-flight pre-serialized 15s cache
// @route   GET /api/submissions/leaderboard/:quizId
// @access  Protected
export const getLeaderboard = async (req, res, next) => {
  try {
    const { quizId } = req.params;
    const isStudent = req.user?.role === 'student';

    if (quizId && quizId !== 'all') {
      const bundle = await getOrLoadQuizBundle(quizId);
      if (!bundle) {
        return res.status(404).json({ message: 'Quiz not found' });
      }
      if (isStudent) {
        if (!bundle.quizMeta.isPublished) {
          return res.status(403).json({ message: 'Leaderboard is not available for unpublished quizzes' });
        }
        const studentClassName =
          typeof req.user.className === 'string'
            ? req.user.className
            : (await withMaxTime(Student.findById(req.user.id).select('className'), 8000).lean())?.className;
        if (!isQuizAccessibleToClass(bundle.quizMeta.classGroup, studentClassName)) {
          return res.status(403).json({ message: 'Leaderboard is not accessible for your class' });
        }
      }
    }

    const { page, limit, skip } = parsePagination(req.query, 50, 100);
    const cacheKey = `submissions:leaderboard:${quizId}:${isStudent ? 'student' : 'teacher'}:p${page}:l${limit}`;

    const cached = await staleWhileRevalidate(memoryCache, cacheKey, 15, 15, async () => {
      const matchStage =
        quizId && quizId !== 'all'
          ? { quizId: new mongoose.Types.ObjectId(quizId), disqualified: { $ne: true } }
          : { disqualified: { $ne: true } };

      const countFilter =
        quizId && quizId !== 'all'
          ? {
              quizId: new mongoose.Types.ObjectId(quizId),
              disqualified: mongoose.trusted({ $ne: true }),
            }
          : { disqualified: mongoose.trusted({ $ne: true }) };

      const pipeline = [
        { $match: matchStage },
        { $sort: { score: -1, timeTaken: 1, submittedAt: 1 } },
        { $skip: skip },
        { $limit: limit },
        {
          $lookup: {
            from: 'students',
            localField: 'studentId',
            foreignField: '_id',
            pipeline: [
              {
                $project: isStudent
                  ? { name: 1, className: 1 }
                  : { name: 1, rollNo: 1, className: 1 },
              },
            ],
            as: 'studentArr',
          },
        },
        {
          $lookup: {
            from: 'quizzes',
            localField: 'quizId',
            foreignField: '_id',
            pipeline: [
              {
                $project: { title: 1, subject: 1, totalMarks: 1, isPublished: 1, classGroup: 1 },
              },
            ],
            as: 'quizArr',
          },
        },
        {
          $project: {
            score: 1,
            totalMarks: 1,
            timeTaken: 1,
            submittedAt: 1,
            disqualified: 1,
            studentId: { $arrayElemAt: ['$studentArr', 0] },
            quizId: { $arrayElemAt: ['$quizArr', 0] },
          },
        },
      ];

      const [rows, total] = await Promise.all([
        withMaxTime(Submission.aggregate(pipeline), 8000),
        Submission.countDocuments(countFilter),
      ]);

      const items = (isStudent ? rows.filter((s) => s.quizId?.isPublished) : rows).map((entry) => {
        if (!isStudent || !entry.studentId) return entry;
        return {
          ...entry,
          studentId: {
            _id: entry.studentId._id,
            name: maskDisplayName(entry.studentId.name),
            className: entry.studentId.className,
          },
        };
      });

      return {
        total,
        serialized: buildPreSerializedPayload(items),
      };
    });

    setPaginationHeaders(res, { page, limit, total: cached.total });
    return sendPreSerializedJson(req, res, cached.serialized, {
      cacheControl: 'private, max-age=15',
    });
  } catch (error) {
    return next(error);
  }
};
