import Submission from '../models/Submission.js';
import Quiz from '../models/Quiz.js';

// @desc    Submit quiz answers (Student)
// @route   POST /api/quiz/:id/submit
// @access  Student
export const submitQuiz = async (req, res) => {
  try {
    const quizId = req.params.id;
    const studentId = req.user.id;
    const { answers, timeTaken } = req.body; // answers: [{ questionId, answerGiven }]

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
      return res.status(400).json({ message: 'You have already submitted this quiz. Multiple attempts are locked.' });
    }

    let calculatedScore = 0;
    const evaluatedAnswers = [];

    quiz.questions.forEach((q) => {
      const userAnsObj = answers?.find((a) => a.questionId === q._id.toString() || a.questionId === q._id);
      const answerGiven = userAnsObj ? String(userAnsObj.answerGiven).trim() : '';

      let isCorrect = false;
      let scoreObtained = 0;
      const maxMarks = Number(q.marks) || 1;

      if (q.type === 'mcq' || q.type === 'trueFalse') {
        if (answerGiven.toLowerCase() === String(q.correctAnswer).trim().toLowerCase()) {
          isCorrect = true;
          scoreObtained = maxMarks;
          calculatedScore += maxMarks;
        }
      } else if (q.type === 'short') {
        // Simple case-insensitive exact or partial match comparison if teacher provided correct answer key
        if (q.correctAnswer && answerGiven.toLowerCase() === String(q.correctAnswer).trim().toLowerCase()) {
          isCorrect = true;
          scoreObtained = maxMarks;
          calculatedScore += maxMarks;
        }
      }

      evaluatedAnswers.push({
        questionId: q._id,
        questionText: q.questionText,
        questionType: q.type,
        options: q.options,
        correctAnswer: q.correctAnswer,
        answerGiven,
        isCorrect,
        scoreObtained,
        maxMarks,
      });
    });

    const submission = await Submission.create({
      quizId,
      studentId,
      answers: evaluatedAnswers,
      score: calculatedScore,
      totalMarks: quiz.totalMarks,
      timeTaken: Number(timeTaken) || 0,
    });

    return res.status(201).json({
      message: 'Your response has been submitted successfully!',
      submission,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get all student results for a specific quiz (Teacher)
// @route   GET /api/quiz/:id/results
// @access  Teacher
export const getTeacherQuizResults = async (req, res) => {
  try {
    const quizId = req.params.id;
    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    const submissions = await Submission.find({ quizId })
      .populate('studentId', 'name rollNo mobileNo')
      .sort({ score: -1, submittedAt: -1 });

    return res.json({
      quiz,
      totalSubmissions: submissions.length,
      submissions,
    });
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
    const submissions = await Submission.find({ studentId })
      .populate('quizId', 'title subject description totalMarks timeLimit')
      .sort({ submittedAt: -1 });

    return res.json(submissions);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get recent submissions overview for Teacher Dashboard
// @route   GET /api/teacher/recent-submissions
// @access  Teacher
export const getRecentSubmissions = async (req, res) => {
  try {
    const submissions = await Submission.find()
      .populate('quizId', 'title subject')
      .populate('studentId', 'name rollNo')
      .sort({ submittedAt: -1 })
      .limit(10);

    return res.json(submissions);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
