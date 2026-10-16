import Quiz from '../models/Quiz.js';
import Submission from '../models/Submission.js';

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
    let query = {};
    if (req.user.role === 'student') {
      query.isPublished = true;
    }

    const quizzes = await Quiz.find(query).sort({ createdAt: -1 });

    // If student, attach submission status for each quiz
    if (req.user.role === 'student') {
      const studentSubmissions = await Submission.find({ studentId: req.user.id });
      const submissionMap = new Map();
      studentSubmissions.forEach(sub => submissionMap.set(sub.quizId.toString(), sub));

      const quizzesWithStatus = quizzes.map(q => {
        const quizObj = q.toObject();
        const sub = submissionMap.get(q._id.toString());
        quizObj.hasSubmitted = !!sub;
        quizObj.submission = sub || null;
        return quizObj;
      });

      return res.json(quizzesWithStatus);
    }

    // For teacher, attach submission count
    const submissions = await Submission.aggregate([
      { $group: { _id: '$quizId', count: { $sum: 1 } } }
    ]);
    const subCountMap = new Map();
    submissions.forEach(s => subCountMap.set(s._id.toString(), s.count));

    const teacherQuizzes = quizzes.map(q => {
      const qObj = q.toObject();
      qObj.submissionCount = subCountMap.get(q._id.toString()) || 0;
      return qObj;
    });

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
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    // For student, hide correct answers during active attempt
    if (req.user.role === 'student') {
      const existingSubmission = await Submission.findOne({
        quizId: quiz._id,
        studentId: req.user.id,
      });

      const quizObj = quiz.toObject();
      if (!existingSubmission) {
        // Strip correct answer for active attempt
        quizObj.questions = quizObj.questions.map(q => ({
          _id: q._id,
          questionText: q.questionText,
          type: q.type,
          options: q.options,
          marks: q.marks,
          negativeMarks: q.negativeMarks,
        }));
      }
      quizObj.hasSubmitted = !!existingSubmission;
      quizObj.submission = existingSubmission;
      return res.json(quizObj);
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

    return res.json({ message: 'Quiz and associated submissions deleted successfully' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
