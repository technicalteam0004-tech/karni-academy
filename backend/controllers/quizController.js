import Quiz from '../models/Quiz.js';
import Submission from '../models/Submission.js';
import memoryCache from '../utils/cache.js';

// @desc    Create a new quiz
// @route   POST /api/quiz/create
// @access  Teacher
export const createQuiz = async (req, res) => {
  try {
    const { title, subject, description, timeLimit, timerMode, timePerQuestion, classGroup, deadline, isPublished, questions } = req.body;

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
    memoryCache.del('teacher:dashboard-stats');

    return res.status(201).json(quiz);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get all quizzes (Teacher sees all, Student sees published only)
// @route   GET /api/quiz/all
// @access  Protected
export const getQuizzes = async (req, res) => {
  try {
    const isStudent = req.user.role === 'student';
    const cacheKey = `quiz:all:${isStudent ? req.user.id : 'teacher'}`;
    const cached = memoryCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const query = isStudent ? { isPublished: true } : {};

    // For student: parallel fetch quizzes + student's submissions using .lean()
    if (isStudent) {
      const [quizzes, studentSubmissions] = await Promise.all([
        Quiz.find(query)
          .select('-questions.questionText -questions.options -questions.correctAnswer -questions.explanation')
          .sort({ createdAt: -1 })
          .lean(),
        Submission.find({ studentId: req.user.id }).lean(),
      ]);

      const submissionMap = new Map();
      studentSubmissions.forEach((sub) => submissionMap.set(sub.quizId.toString(), sub));

      const quizzesWithStatus = quizzes.map((q) => {
        const sub = submissionMap.get(q._id.toString());
        return {
          ...q,
          hasSubmitted: !!sub,
          submission: sub || null,
        };
      });

      memoryCache.set(cacheKey, quizzesWithStatus, 30);
      return res.json(quizzesWithStatus);
    }

    // For teacher: parallel fetch quizzes + aggregate counts using .lean()
    const [quizzes, submissions] = await Promise.all([
      Quiz.find(query)
        .select('-questions.questionText -questions.options -questions.correctAnswer -questions.explanation')
        .sort({ createdAt: -1 })
        .lean(),
      Submission.aggregate([
        { $group: { _id: '$quizId', count: { $sum: 1 } } },
      ]),
    ]);

    const subCountMap = new Map();
    submissions.forEach((s) => subCountMap.set(s._id.toString(), s.count));

    const teacherQuizzes = quizzes.map((q) => ({
      ...q,
      submissionCount: subCountMap.get(q._id.toString()) || 0,
    }));

    memoryCache.set(cacheKey, teacherQuizzes, 30);
    return res.json(teacherQuizzes);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get quiz by ID
// @route   GET /api/quiz/:id
// @access  Protected
export const getQuizById = async (req, res) => {
  try {
    const isStudent = req.user.role === 'student';
    const quiz = await Quiz.findById(req.params.id).lean();
    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    // For student, block unpublished quizzes (unless previously submitted) & hide correct answers
    if (isStudent) {
      const existingSubmission = await Submission.findOne({
        quizId: quiz._id,
        studentId: req.user.id,
      }).lean();

      if (!quiz.isPublished && !existingSubmission) {
        return res.status(403).json({ message: 'This quiz is not published yet' });
      }

      if (!existingSubmission) {
        // Strip correct answer for active attempt
        quiz.questions = (quiz.questions || []).map((q) => ({
          _id: q._id,
          questionText: q.questionText,
          type: q.type,
          options: q.options,
          marks: q.marks,
          negativeMarks: q.negativeMarks,
        }));
      }
      quiz.hasSubmitted = !!existingSubmission;
      quiz.submission = existingSubmission;
      return res.json(quiz);
    }

    return res.json(quiz);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Update quiz
// @route   PUT /api/quiz/:id
// @access  Teacher
export const updateQuiz = async (req, res) => {
  try {
    const { title, subject, description, timeLimit, timerMode, timePerQuestion, classGroup, deadline, isPublished, questions } = req.body;

    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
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
    memoryCache.del('teacher:dashboard-stats');
    return res.json(updatedQuiz);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Delete quiz
// @route   DELETE /api/quiz/:id
// @access  Teacher
export const deleteQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    await Quiz.deleteOne({ _id: quiz._id });
    await Submission.deleteMany({ quizId: quiz._id });

    memoryCache.delByPrefix('quiz:');
    memoryCache.delByPrefix('submissions:');
    memoryCache.del('teacher:dashboard-stats');

    return res.json({ message: 'Quiz and associated submissions deleted successfully' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
