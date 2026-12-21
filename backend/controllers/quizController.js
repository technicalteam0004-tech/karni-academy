import Quiz from '../models/Quiz.js';
import Submission from '../models/Submission.js';
import Attempt from '../models/Attempt.js';
import Student from '../models/Student.js';
import memoryCache from '../utils/cache.js';
import { singleFlight, staleWhileRevalidate } from '../utils/singleFlight.js';
import { buildPreSerializedPayload, sendPreSerializedJson } from '../utils/httpCacheHelper.js';
import { parsePagination, setPaginationHeaders } from '../utils/paginationHelper.js';
import { recordAuditEvent } from '../utils/auditLogger.js';
import {
  isQuizAccessibleToClass,
  buildQuizCacheBundle,
} from '../utils/quizAccessHelper.js';

const withMaxTime = (query, ms = 8000) =>
  typeof query?.maxTimeMS === 'function' ? query.maxTimeMS(ms) : query;

export const getOrLoadQuizBundle = async (quizId) => {
  const cacheKey = `quiz:bundle:${quizId}`;
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;

  return singleFlight(`sf:${cacheKey}`, async () => {
    const again = memoryCache.get(cacheKey);
    if (again) return again;

    const quizDoc = await withMaxTime(Quiz.findById(quizId), 8000).lean();
    if (!quizDoc) return null;

    const bundle = buildQuizCacheBundle(quizDoc);
    memoryCache.set(cacheKey, bundle, 60);
    return bundle;
  });
};

// @desc    Create a new quiz
// @route   POST /api/quiz/create
// @access  Teacher
export const createQuiz = async (req, res, next) => {
  try {
    const {
      title,
      subject,
      description,
      timeLimit,
      timerMode,
      timePerQuestion,
      classGroup,
      deadline,
      isPublished,
      questions,
    } = req.body;

    if (!title || !subject) {
      return res.status(400).json({ message: 'Quiz Title and Subject are required' });
    }

    const questionsList = (questions || []).map((q) => ({
      ...q,
      marks: Number(q.marks) || 1,
      negativeMarks:
        q.negativeMarks !== undefined && q.negativeMarks !== null && q.negativeMarks !== ''
          ? Number(q.negativeMarks)
          : null,
    }));
    const totalMarks = questionsList.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);

    const quiz = await Quiz.create({
      teacherId: req.user.id,
      title,
      subject,
      description: description || '',
      timeLimit: Number(timeLimit) || 0,
      timerMode: timerMode || 'whole',
      timePerQuestion: Number(timePerQuestion) || 60,
      classGroup: classGroup || 'All',
      deadline: deadline ? new Date(deadline) : null,
      isPublished: Boolean(isPublished),
      totalMarks,
      questions: questionsList,
    });

    memoryCache.delByPrefix('quiz:');
    memoryCache.delByPrefix('teacher:');
    memoryCache.delByPrefix('home:');
    await recordAuditEvent({
      req,
      action: quiz.isPublished ? 'quiz_published' : 'quiz_created',
      targetType: 'quiz',
      targetId: quiz._id,
      outcome: 'success',
    });

    return res.status(201).json(quiz);
  } catch (error) {
    return next(error);
  }
};

// @desc    Get all quizzes (Teacher sees all, Student sees published for their class)
// @route   GET /api/quiz/all
// @access  Protected
export const getQuizzes = async (req, res, next) => {
  try {
    const isStudent = req.user.role === 'student';
    const { page, limit, skip } = parsePagination(req.query, 100, 100);

    if (isStudent) {
      const [publishedPayload, studentSubmissions, fallbackStudentDoc] = await Promise.all([
        staleWhileRevalidate(
          memoryCache,
          `quiz:published:list:p${page}:l${limit}`,
          30,
          30,
          async () => {
            const [rows, total] = await Promise.all([
              withMaxTime(
                Quiz.find({ isPublished: true })
                  .select('title subject description timeLimit timerMode timePerQuestion classGroup deadline isPublished totalMarks createdAt questions._id')
                  .sort({ createdAt: -1 })
                  .skip(skip)
                  .limit(limit),
                8000
              ).lean(),
              Quiz.countDocuments({ isPublished: true }),
            ]);
            return { rows, total };
          }
        ),
        withMaxTime(
          Submission.find({ studentId: req.user.id })
            .select('quizId score totalMarks submittedAt disqualified timeTaken')
            .sort({ submittedAt: -1 })
            .limit(100),
          8000
        ).lean(),
        typeof req.user.className === 'string'
          ? Promise.resolve(null)
          : withMaxTime(Student.findById(req.user.id).select('className'), 8000).lean(),
      ]);

      const studentClassName =
        typeof req.user.className === 'string' ? req.user.className : fallbackStudentDoc?.className;
      const submissionMap = new Map();
      studentSubmissions.forEach((sub) => submissionMap.set(String(sub.quizId), sub));

      const accessibleQuizzes = publishedPayload.rows.filter((q) =>
        isQuizAccessibleToClass(q.classGroup, studentClassName)
      );

      const quizzesWithStatus = accessibleQuizzes.map((q) => {
        const sub = submissionMap.get(String(q._id));
        return {
          ...q,
          hasSubmitted: Boolean(sub),
          submission: sub || null,
        };
      });

      setPaginationHeaders(res, { page, limit, total: publishedPayload.total });
      return sendPreSerializedJson(req, res, buildPreSerializedPayload(quizzesWithStatus), {
        cacheControl: 'private, max-age=10',
      });
    }

    const teacherPayload = await staleWhileRevalidate(
      memoryCache,
      `quiz:teacher:list:p${page}:l${limit}`,
      20,
      20,
      async () => {
        const [quizzes, submissions, total] = await Promise.all([
          withMaxTime(
            Quiz.find()
              .select('title subject description timeLimit timerMode timePerQuestion classGroup deadline isPublished totalMarks createdAt questions._id')
              .sort({ createdAt: -1 })
              .skip(skip)
              .limit(limit),
            8000
          ).lean(),
          withMaxTime(Submission.aggregate([{ $group: { _id: '$quizId', count: { $sum: 1 } } }]), 8000),
          Quiz.estimatedDocumentCount(),
        ]);

        const subCountMap = new Map();
        submissions.forEach((s) => subCountMap.set(String(s._id), s.count));

        const teacherQuizzes = quizzes.map((q) => ({
          ...q,
          submissionCount: subCountMap.get(String(q._id)) || 0,
        }));

        return {
          total,
          serialized: buildPreSerializedPayload(teacherQuizzes),
        };
      }
    );

    setPaginationHeaders(res, { page, limit, total: teacherPayload.total });
    return sendPreSerializedJson(req, res, teacherPayload.serialized, {
      cacheControl: 'private, max-age=10',
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get quiz by ID (caches shared student-safe bundle; merges per-student status cleanly)
// @route   GET /api/quiz/:id
// @access  Protected
export const getQuizById = async (req, res, next) => {
  try {
    const quizId = req.params.id;
    const isStudent = req.user.role === 'student';

    if (isStudent) {
      const [bundle, existingSubmission, existingAttempt, fallbackStudentDoc] = await Promise.all([
        getOrLoadQuizBundle(quizId),
        withMaxTime(
          Submission.findOne({ quizId, studentId: req.user.id })
            .select('_id score totalMarks submittedAt disqualified timeTaken'),
          8000
        ).lean(),
        withMaxTime(Attempt.findOne({ quizId, studentId: req.user.id }), 8000).lean(),
        typeof req.user.className === 'string'
          ? Promise.resolve(null)
          : withMaxTime(Student.findById(req.user.id).select('className'), 8000).lean(),
      ]);

      if (!bundle) {
        return res.status(404).json({ message: 'Quiz not found' });
      }

      const studentClassName =
        typeof req.user.className === 'string' ? req.user.className : fallbackStudentDoc?.className;
      if (!isQuizAccessibleToClass(bundle.quizMeta.classGroup, studentClassName)) {
        return res.status(403).json({ message: 'This quiz is not assigned to your class' });
      }

      if (!bundle.quizMeta.isPublished && !existingSubmission) {
        return res.status(403).json({ message: 'This quiz is not published yet' });
      }

      const hasStartedInProgress = existingAttempt && existingAttempt.status === 'in_progress';
      res.setHeader('Cache-Control', 'private, max-age=10');

      return res.json({
        ...bundle.quizMeta,
        hasSubmitted: Boolean(existingSubmission),
        submission: existingSubmission,
        attempt: existingAttempt || null,
        serverTime: new Date().toISOString(),
        questions: hasStartedInProgress ? bundle.attemptQuestions : bundle.preStartQuestions,
      });
    }

    const cacheKey = `quiz:teacher-doc:${quizId}`;
    let quiz = memoryCache.get(cacheKey);
    if (!quiz) {
      quiz = await singleFlight(`sf:${cacheKey}`, () =>
        withMaxTime(Quiz.findById(quizId), 8000).lean()
      );
      if (!quiz) {
        return res.status(404).json({ message: 'Quiz not found' });
      }
      memoryCache.set(cacheKey, quiz, 60);
    }

    return res.json(quiz);
  } catch (error) {
    return next(error);
  }
};

// @desc    Update quiz
// @route   PUT /api/quiz/:id
// @access  Teacher
export const updateQuiz = async (req, res, next) => {
  try {
    const {
      title,
      subject,
      description,
      timeLimit,
      timerMode,
      timePerQuestion,
      classGroup,
      deadline,
      isPublished,
      questions,
    } = req.body;

    const quiz = await Quiz.findById(req.params.id);
    if (!quiz || (!req.user.isAdmin && String(quiz.teacherId || '') !== String(req.user.id))) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    if (title !== undefined) quiz.title = title;
    if (subject !== undefined) quiz.subject = subject;
    if (description !== undefined) quiz.description = description;
    if (timeLimit !== undefined) quiz.timeLimit = Number(timeLimit);
    if (timerMode !== undefined) quiz.timerMode = timerMode;
    if (timePerQuestion !== undefined) quiz.timePerQuestion = Number(timePerQuestion);
    if (classGroup !== undefined) quiz.classGroup = classGroup;
    if (deadline !== undefined) quiz.deadline = deadline ? new Date(deadline) : null;
    if (isPublished !== undefined) quiz.isPublished = Boolean(isPublished);

    if (questions) {
      quiz.questions = questions.map((q) => ({
        ...q,
        marks: Number(q.marks) || 1,
        negativeMarks:
          q.negativeMarks !== undefined && q.negativeMarks !== null && q.negativeMarks !== ''
            ? Number(q.negativeMarks)
            : null,
      }));
      quiz.totalMarks = quiz.questions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);
    }

    const updatedQuiz = await quiz.save();
    memoryCache.delByPrefix('quiz:');
    memoryCache.delByPrefix('submissions:');
    memoryCache.delByPrefix('teacher:');
    memoryCache.delByPrefix('home:');
    await recordAuditEvent({
      req,
      action: isPublished ? 'quiz_published' : 'quiz_updated',
      targetType: 'quiz',
      targetId: updatedQuiz._id,
      outcome: 'success',
    });
    return res.json(updatedQuiz);
  } catch (error) {
    return next(error);
  }
};

// @desc    Delete quiz
// @route   DELETE /api/quiz/:id
// @access  Teacher
export const deleteQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz || (!req.user.isAdmin && String(quiz.teacherId || '') !== String(req.user.id))) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    await Quiz.deleteOne({ _id: quiz._id });
    await Promise.all([
      Submission.deleteMany({ quizId: quiz._id }),
      Attempt.deleteMany({ quizId: quiz._id }),
    ]);

    memoryCache.delByPrefix('quiz:');
    memoryCache.delByPrefix('submissions:');
    memoryCache.delByPrefix('teacher:');
    memoryCache.delByPrefix('home:');
    await recordAuditEvent({
      req,
      action: 'quiz_deleted',
      targetType: 'quiz',
      targetId: quiz._id,
      outcome: 'success',
    });

    return res.json({ message: 'Quiz and associated submissions deleted successfully' });
  } catch (error) {
    return next(error);
  }
};
