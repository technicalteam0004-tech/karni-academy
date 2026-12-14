import Submission from '../models/Submission.js';
import Quiz from '../models/Quiz.js';
import memoryCache from '../utils/cache.js';

// @desc    Submit quiz answers (Student)
// @route   POST /api/quiz/:id/submit
// @access  Student
export const submitQuiz = async (req, res) => {
  try {
    const quizId = req.params.id;
    const studentId = req.user.id;
    const { answers, timeTaken, disqualified } = req.body; // answers: [{ questionId, answerGiven }]

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    if (!quiz.isPublished) {
      return res.status(400).json({ message: 'Cannot submit to an unpublished quiz' });
    }

    // Check existing submission
    const existingSubmission = await Submission.findOne({ quizId, studentId });
    if (existingSubmission) {
      return res.status(400).json({
        message: 'You have already submitted this quiz. Multiple attempts are locked.',
        submission: existingSubmission,
      });
    }

    let calculatedScore = 0;
    const evaluatedAnswers = [];

    if (quiz.questions && Array.isArray(quiz.questions)) {
      quiz.questions.forEach((q) => {
        if (!q) return;
        const qIdStr = q._id ? q._id.toString() : '';
        const userAnsObj = answers?.find((a) => String(a.questionId) === qIdStr);
        const answerGiven = userAnsObj && userAnsObj.answerGiven !== undefined && userAnsObj.answerGiven !== null ? String(userAnsObj.answerGiven).trim() : '';

        let isCorrect = false;
        let scoreObtained = 0;
        const maxMarks = Number(q.marks) || 1;
        const negMarks =
          q.negativeMarks !== undefined && q.negativeMarks !== null && q.negativeMarks !== ''
            ? Math.max(0, Number(q.negativeMarks))
            : 0;

        const correctAnswerStr = q.correctAnswer !== undefined && q.correctAnswer !== null ? String(q.correctAnswer).trim() : '';

        if (!answerGiven) {
          // Unanswered / Unattempted: receives 0 marks (No deduction)
          isCorrect = false;
          scoreObtained = 0;
        } else if (correctAnswerStr && answerGiven.toLowerCase() === correctAnswerStr.toLowerCase()) {
          // Correct answer: adds full question marks
          isCorrect = true;
          scoreObtained = maxMarks;
          calculatedScore += maxMarks;
        } else {
          // Wrong answer: deduct negative marks if configured (> 0), otherwise normal (0 marks)
          isCorrect = false;
          if (negMarks > 0) {
            scoreObtained = -negMarks;
            calculatedScore -= negMarks;
          } else {
            scoreObtained = 0;
          }
        }

        scoreObtained = Math.round(scoreObtained * 100) / 100;

        evaluatedAnswers.push({
          questionId: q._id,
          questionText: q.questionText || '',
          questionType: q.type || 'mcq',
          options: q.options || [],
          correctAnswer: q.correctAnswer || '',
          answerGiven,
          isCorrect,
          scoreObtained,
          maxMarks,
          negativeMarks: negMarks > 0 ? negMarks : null,
        });
      });
    }

    calculatedScore = Math.max(0, Math.round(calculatedScore * 100) / 100);

    const submission = await Submission.create({
      quizId,
      studentId,
      answers: evaluatedAnswers,
      score: calculatedScore,
      totalMarks: quiz.totalMarks || 0,
      timeTaken: Number(timeTaken) || 0,
      disqualified: Boolean(disqualified),
    });

    // Invalidate caches affected by new submission
    memoryCache.delByPrefix('submissions:');
    memoryCache.delByPrefix('quiz:all:');
    memoryCache.del('teacher:dashboard-stats');
    memoryCache.del('teacher:all-students');

    return res.status(201).json({
      message: 'Your response has been submitted successfully!',
      submission,
    });
  } catch (error) {
    console.error('Error submitting quiz:', error);
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get all student results for a specific quiz (Teacher)
// @route   GET /api/quiz/:id/results
// @access  Teacher
export const getTeacherQuizResults = async (req, res) => {
  try {
    const quizId = req.params.id;
    const cacheKey = `submissions:results:${quizId}`;
    const cached = memoryCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const [quiz, submissions] = await Promise.all([
      Quiz.findById(quizId).select('title subject description totalMarks').lean(),
      Submission.find({ quizId })
        .populate('studentId', 'name rollNo mobileNo')
        .sort({ score: -1, submittedAt: -1 })
        .lean(),
    ]);

    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    const resultPayload = {
      quiz,
      totalSubmissions: submissions.length,
      submissions,
    };
    memoryCache.set(cacheKey, resultPayload, 30); // 30s TTL
    return res.json(resultPayload);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get current student's own submissions
// @route   GET /api/student/submissions
// @access  Student
export const getStudentSubmissions = async (req, res) => {
  try {
    const studentId = req.user.id;
    const cacheKey = `submissions:student:${studentId}`;
    const cached = memoryCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const submissions = await Submission.find({ studentId })
      .populate('quizId', 'title subject description totalMarks timeLimit')
      .sort({ submittedAt: -1 })
      .lean();

    memoryCache.set(cacheKey, submissions, 30); // 30s TTL
    return res.json(submissions);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Allow student retake by removing/resetting submission (Teacher)
// @route   POST /api/submissions/:id/allow-retake
// @access  Teacher
export const allowRetake = async (req, res) => {
  try {
    const submissionId = req.params.id;
    const submission = await Submission.findById(submissionId).lean();
    if (!submission) {
      return res.status(404).json({ message: 'Submission record not found' });
    }

    await Submission.deleteOne({ _id: submissionId });

    memoryCache.delByPrefix('submissions:');
    memoryCache.delByPrefix('quiz:all:');
    memoryCache.del('teacher:dashboard-stats');
    memoryCache.del('teacher:all-students');

    return res.json({ message: 'Retake allowed successfully. Student submission reset.' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get leaderboard rankings for a quiz
// @route   GET /api/submissions/leaderboard/:quizId
// @access  Protected
export const getLeaderboard = async (req, res) => {
  try {
    const { quizId } = req.params;
    const cacheKey = `submissions:leaderboard:${quizId}`;
    const cached = memoryCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const query = quizId && quizId !== 'all' ? { quizId, disqualified: { $ne: true } } : { disqualified: { $ne: true } };

    // High Performance: Exclude massive 'answers' array and inline Base64 avatars from leaderboard queries
    const submissions = await Submission.find(query)
      .select('-answers')
      .populate('studentId', 'name rollNo className')
      .populate('quizId', 'title subject totalMarks')
      .sort({ score: -1, timeTaken: 1, submittedAt: 1 })
      .lean();

    memoryCache.set(cacheKey, submissions, 30); // 30s TTL
    return res.json(submissions);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

