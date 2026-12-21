import mongoose from 'mongoose';

export const isQuizAccessibleToClass = (quizClassGroup, studentClassName) => {
  const group = String(quizClassGroup || 'All').trim().toLowerCase();
  if (!group || group === 'all') return true;
  return group === String(studentClassName || '').trim().toLowerCase();
};

export const stripQuestionsPreStart = (questions = []) =>
  questions.map((q) => ({
    _id: q._id,
    marks: q.marks,
    negativeMarks: q.negativeMarks,
  }));

export const stripQuestionsForAttempt = (questions = []) =>
  questions.map((q) => ({
    _id: q._id,
    questionText: q.questionText,
    type: q.type,
    options: q.options,
    marks: q.marks,
    negativeMarks: q.negativeMarks,
  }));

/**
 * Precomputes lightweight quiz cache structures once per quiz version:
 * - quizMeta: metadata without questions/answers
 * - preStartQuestionsJson / attemptQuestionsJson: student-safe question views
 * - answerKeyMap: Map(questionId -> grading metadata) kept strictly server-side
 */
export const buildQuizCacheBundle = (quizDoc) => {
  const questions = Array.isArray(quizDoc?.questions) ? quizDoc.questions : [];
  const answerKeyMap = new Map();
  const orderedQuestionIds = [];

  for (const q of questions) {
    if (!q) continue;
    const qIdStr = q._id ? String(q._id) : '';
    const qType = q.type || 'mcq';
    const options = Array.isArray(q.options) ? q.options : [];
    const validOptionsSet = new Set(options.map((o) => String(o).trim()));
    const maxMarks = Number(q.marks) || 1;
    const negMarks =
      q.negativeMarks !== undefined && q.negativeMarks !== null && q.negativeMarks !== ''
        ? Math.max(0, Number(q.negativeMarks))
        : 0;
    const correctAnswerStr =
      q.correctAnswer !== undefined && q.correctAnswer !== null
        ? String(q.correctAnswer).trim()
        : '';

    orderedQuestionIds.push(qIdStr);
    answerKeyMap.set(qIdStr, {
      _id: q._id,
      questionText: q.questionText || '',
      type: qType,
      options,
      validOptionsSet,
      correctAnswer: q.correctAnswer || '',
      correctAnswerLower: correctAnswerStr.toLowerCase(),
      maxMarks,
      negMarks,
    });
  }

  const { questions: _omitQuestions, ...quizMeta } = quizDoc;
  return {
    quizMeta,
    totalQuestions: questions.length,
    preStartQuestions: stripQuestionsPreStart(questions),
    attemptQuestions: stripQuestionsForAttempt(questions),
    orderedQuestionIds,
    answerKeyMap,
  };
};

/**
 * Validates submitted answers against the quiz schema & options, and scores them server-side.
 * Accepts either a precomputed bundle (from buildQuizCacheBundle) or a raw quiz document.
 */
export const evaluateQuizAnswers = (quizOrBundle, rawAnswers) => {
  if (rawAnswers !== undefined && !Array.isArray(rawAnswers)) {
    const err = new Error('Answers must be an array');
    err.statusCode = 400;
    throw err;
  }

  const bundle = quizOrBundle?.answerKeyMap ? quizOrBundle : buildQuizCacheBundle(quizOrBundle);
  const { answerKeyMap, orderedQuestionIds, totalQuestions } = bundle;
  const answersList = rawAnswers || [];

  if (answersList.length > totalQuestions) {
    const err = new Error('Too many answers provided');
    err.statusCode = 400;
    throw err;
  }

  const answerMap = new Map();
  for (const item of answersList) {
    if (!item || typeof item !== 'object') {
      const err = new Error('Invalid answer entry');
      err.statusCode = 400;
      throw err;
    }
    const qIdStr = String(item.questionId || '');
    if (!mongoose.isValidObjectId(qIdStr) || !answerKeyMap.has(qIdStr)) {
      const err = new Error('Answer references an invalid question for this quiz');
      err.statusCode = 400;
      throw err;
    }
    const given =
      item.answerGiven !== undefined && item.answerGiven !== null
        ? String(item.answerGiven).trim()
        : '';
    if (given.length > 500) {
      const err = new Error('Answer text exceeds maximum allowed length');
      err.statusCode = 400;
      throw err;
    }
    answerMap.set(qIdStr, given);
  }

  let calculatedScore = 0;
  const evaluatedAnswers = [];

  for (const qIdStr of orderedQuestionIds) {
    const entry = answerKeyMap.get(qIdStr);
    if (!entry) continue;

    let answerGiven = answerMap.get(qIdStr) ?? '';
    if (entry.type === 'mcq' && answerGiven && !entry.validOptionsSet.has(answerGiven)) {
      answerGiven = '';
    }

    let isCorrect = false;
    let scoreObtained = 0;

    if (!answerGiven) {
      isCorrect = false;
      scoreObtained = 0;
    } else if (entry.correctAnswerLower && answerGiven.toLowerCase() === entry.correctAnswerLower) {
      isCorrect = true;
      scoreObtained = entry.maxMarks;
      calculatedScore += entry.maxMarks;
    } else {
      isCorrect = false;
      if (entry.negMarks > 0) {
        scoreObtained = -entry.negMarks;
        calculatedScore -= entry.negMarks;
      } else {
        scoreObtained = 0;
      }
    }

    scoreObtained = Math.round(scoreObtained * 100) / 100;

    evaluatedAnswers.push({
      questionId: entry._id,
      questionText: entry.questionText,
      questionType: entry.type,
      options: entry.options,
      correctAnswer: entry.correctAnswer,
      answerGiven,
      isCorrect,
      scoreObtained,
      maxMarks: entry.maxMarks,
      negativeMarks: entry.negMarks > 0 ? entry.negMarks : null,
    });
  }

  calculatedScore = Math.max(0, Math.round(calculatedScore * 100) / 100);
  return { calculatedScore, evaluatedAnswers };
};
