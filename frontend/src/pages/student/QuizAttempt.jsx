import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  Clock,
  CheckCircle,
  ArrowLeft,
  ArrowRight,
  Send,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';

const QuizAttempt = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const timerRef = useRef(null);
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    fetchQuizData();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [id]);

  const fetchQuizData = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/quiz/${id}`);
      const quizData = res.data;

      if (quizData.hasSubmitted) {
        setAlreadySubmitted(true);
        setSubmissionResult({
          message: 'You have already completed this quiz.',
          submission: quizData.submission,
        });
        setLoading(false);
        return;
      }

      setQuiz(quizData);

      // Handle Timer Setup: Whole vs Per-Question
      if (quizData.timerMode === 'perQuestion') {
        const perSecs = quizData.timePerQuestion || 60;
        setTimeLeft(perSecs);
      } else if (quizData.timeLimit && quizData.timeLimit > 0) {
        const totalSecs = quizData.timeLimit * 60;
        setTimeLeft(totalSecs);
      }

      startTimeRef.current = Date.now();
    } catch (err) {
      console.error('Failed to load quiz attempt:', err);
      const msg = err.response?.data?.message || err.message || 'Failed to load quiz';
      setSubmitError(`Load Error: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  // Timer interval effect
  useEffect(() => {
    if (!quiz || alreadySubmitted || submissionResult) return;

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (quiz.timerMode === 'perQuestion') {
            // Auto advance or submit if last question
            handlePerQuestionTimeout();
            return quiz.timePerQuestion || 60;
          } else {
            clearInterval(timerRef.current);
            handleAutoSubmit();
            return 0;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [quiz, currentQuestionIndex, alreadySubmitted, submissionResult]);

  // Tab switch detection (Page Visibility API)
  useEffect(() => {
    if (!quiz || alreadySubmitted || submissionResult) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleDisqualification();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [quiz, alreadySubmitted, submissionResult, answers]);

  const handlePerQuestionTimeout = () => {
    if (!quiz || !quiz.questions) return;
    if (currentQuestionIndex < quiz.questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      submitAnswers(false);
    }
  };

  const handleDisqualification = async () => {
    if (submitting || alreadySubmitted || submissionResult) return;
    if (timerRef.current) clearInterval(timerRef.current);

    try {
      setSubmitting(true);
      const timeTakenSecs = Math.round((Date.now() - startTimeRef.current) / 1000);
      const formattedAnswers = Object.entries(answers).map(([qId, ansGiven]) => ({
        questionId: qId,
        answerGiven: ansGiven,
      }));

      const res = await api.post(`/quiz/${id}/submit`, {
        answers: formattedAnswers,
        timeTaken: timeTakenSecs,
        disqualified: true,
      });

      setSubmissionResult({
        message: 'You were disqualified for switching tabs!',
        disqualified: true,
        submission: res.data.submission,
      });
    } catch (err) {
      console.error('Error recording disqualification:', err);
      const errorMsg = err.response?.data?.message || err.message || 'Error recording disqualification';
      setSubmitError(errorMsg);
      // Ensure UI always shows disqualified state even if DB already recorded attempt
      setSubmissionResult({
        message: 'You were disqualified for switching tabs!',
        disqualified: true,
        submission: err.response?.data?.submission || null,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectOption = (questionId, value) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: value,
    }));
  };

  const handleAutoSubmit = () => {
    alert('Time limit expired! Auto-submitting your quiz responses...');
    submitAnswers(false);
  };

  const submitAnswers = async (isDisqualified = false) => {
    if (submitting || alreadySubmitted || submissionResult) return;

    const disqualifiedFlag = typeof isDisqualified === 'boolean' ? isDisqualified : false;

    try {
      setSubmitting(true);
      setSubmitError(null);
      if (timerRef.current) clearInterval(timerRef.current);

      const timeTakenSecs = Math.round((Date.now() - startTimeRef.current) / 1000);

      const formattedAnswers = Object.entries(answers).map(([qId, ansGiven]) => ({
        questionId: qId,
        answerGiven: ansGiven,
      }));

      const res = await api.post(`/quiz/${id}/submit`, {
        answers: formattedAnswers,
        timeTaken: timeTakenSecs,
        disqualified: disqualifiedFlag,
      });

      setSubmissionResult(res.data);
    } catch (err) {
      const errorDetail = err.response?.data?.message || err.message || 'Unknown submission error';
      setSubmitError(errorDetail);

      if (err.response?.data?.submission) {
        setSubmissionResult({
          message: err.response.data.message || 'Quiz already submitted.',
          submission: err.response.data.submission,
          disqualified: err.response.data.submission?.disqualified || false,
        });
        return;
      }
      if (err.response?.status === 400 && err.response?.data?.message?.includes('already submitted')) {
        setAlreadySubmitted(true);
        fetchQuizData();
        return;
      }
      alert(`Submission Failed: ${errorDetail}`);
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (seconds) => {
    if (seconds === null) return null;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6B8058]"></div>
        </div>
      </div>
    );
  }

  if (alreadySubmitted || submissionResult) {
    const sub = submissionResult?.submission;
    const isDisqualified = submissionResult?.disqualified || sub?.disqualified;

    return (
      <div className="min-h-screen bg-[#F4F2EC] flex flex-col font-sans">
        <Navbar />
        <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-12 flex items-center justify-center">
          <div className="calm-card p-8 bg-white text-center space-y-6 w-full border border-[#EAE7DF] shadow-md rounded-3xl">
            {isDisqualified ? (
              <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-10 h-10 text-red-600" />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#E2ECE0] text-[#3B5729] flex items-center justify-center mx-auto">
                <CheckCircle className="w-10 h-10" />
              </div>
            )}

            <div className="space-y-3">
              <h1 className={`text-2xl font-bold ${isDisqualified ? 'text-red-600' : 'text-[#2B2E27]'}`}>
                {isDisqualified
                  ? 'Tab Switching Detected!'
                  : submissionResult?.message || 'Your response has been submitted successfully!'}
              </h1>
              
              {isDisqualified ? (
                <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-left space-y-2">
                  <p className="text-sm font-semibold text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600" />
                    You cannot change tabs during the quiz.
                  </p>
                  <p className="text-xs text-red-700 leading-relaxed">
                    Switching browser tabs or leaving the quiz window is strictly prohibited. Your quiz attempt has been auto-submitted and flagged.
                  </p>
                  <div className="pt-2 border-t border-red-200 text-xs font-medium text-red-900">
                    💡 <strong>Need a retake?</strong> Contact your teacher to clear this submission and allow you to retake the quiz.
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#7A7D73]">
                  Quiz retakes are locked. Your evaluated score is recorded.
                </p>
              )}
            </div>

            {!isDisqualified && sub && (
              <div className="p-4 bg-[#E4E7DD]/50 rounded-2xl text-left space-y-1.5 text-xs text-[#7A7D73]">
                <div className="flex justify-between items-center font-semibold text-sm">
                  <span className="text-[#7A7D73]">Score Obtained:</span>
                  <span className="text-[#3B5729] text-lg font-bold">
                    {sub.score} / {sub.totalMarks}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span>Time Taken:</span>
                  <span>{Math.floor((sub.timeTaken || 0) / 60)}m {(sub.timeTaken || 0) % 60}s</span>
                </div>
              </div>
            )}

            <div className="flex justify-center gap-3 pt-2">
              <button onClick={() => navigate('/student/dashboard')} className="btn-sage">
                Return to Dashboard
              </button>
              {!isDisqualified && (
                <button
                  onClick={() => navigate('/student/my-submissions')}
                  className="btn-sage-secondary"
                >
                  View Detailed Answers
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const currentQ = quiz.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === quiz.questions.length - 1;

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {submitError && (
          <div className="p-4 bg-red-100 border border-red-300 text-red-800 rounded-2xl text-sm flex items-center justify-between gap-3">
            <div>
              <strong>Submission Error:</strong> {submitError}
            </div>
            <button onClick={() => setSubmitError(null)} className="text-red-600 font-bold hover:underline text-xs">
              Dismiss
            </button>
          </div>
        )}

        {/* Header Bar */}
        <div className="calm-card p-5 bg-[#F9F7F1] flex items-center justify-between gap-4">
          <div>
            <span className="badge-sage text-xs">
              {quiz.subject}
            </span>
            <h1 className="text-xl font-medium text-[#2B2E27] mt-1">{quiz.title}</h1>
          </div>

          {timeLeft !== null && (
            <div
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full font-mono text-base font-bold ${
                timeLeft < 180 ? 'bg-[#FDF2F2] text-[#9B3C3C]' : 'bg-[#E4E7DD] text-[#6B8058]'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatTimer(timeLeft)}</span>
            </div>
          )}
        </div>

        {/* Question Bubbles */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {quiz.questions.map((q, idx) => {
            const isAnswered = Boolean(answers[q._id]);
            const isCurrent = idx === currentQuestionIndex;

            return (
              <button
                key={q._id}
                onClick={() => setCurrentQuestionIndex(idx)}
                className={`w-9 h-9 rounded-full font-bold text-xs flex items-center justify-center flex-shrink-0 transition ${
                  isCurrent
                    ? 'bg-[#6B8058] text-white'
                    : isAnswered
                    ? 'bg-[#E2ECE0] text-[#3B5729]'
                    : 'bg-[#E4E7DD] text-[#7A7D73] hover:text-[#2B2E27]'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Question Player */}
        {currentQ && (
          <div className="calm-card p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#EAE7DF] pb-3">
              <span className="font-semibold text-[#6B8058] text-xs uppercase tracking-wider">
                Question {currentQuestionIndex + 1} of {quiz.questions.length}
              </span>
              <span className="text-xs font-semibold text-[#7A7D73] bg-[#E4E7DD] px-2.5 py-1 rounded-full">
                {currentQ.marks || 1} Mark(s)
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-medium text-[#2B2E27]">
              {currentQ.questionText}
            </h2>

            <div className="space-y-3 pt-2">
              {currentQ.options?.map((opt, oIdx) => {
                const selected = answers[currentQ._id] === opt;
                return (
                  <label
                    key={oIdx}
                    className={`flex items-center gap-3 p-4 rounded-full border cursor-pointer transition ${
                      selected
                        ? 'border-[#D9762F] bg-[#FFEFE4] text-[#33291F] font-semibold'
                        : 'border-[#EAE7DF] bg-[#F9F7F1] hover:bg-[#FFEFE4]/40 text-[#2B2E27]'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`q_${currentQ._id}`}
                      checked={selected}
                      onChange={() => handleSelectOption(currentQ._id, opt)}
                      className="w-4 h-4 accent-[#D9762F] cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#8C7E72] w-4">
                      {String.fromCharCode(65 + oIdx)}.
                    </span>
                    <span className="text-sm">{opt}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Navigation */}
        <div className="flex items-center justify-between pt-2">
          <button
            onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentQuestionIndex === 0}
            className="btn-sage-secondary disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" /> Previous
          </button>

          {isLastQuestion ? (
            <button
              onClick={() => submitAnswers(false)}
              disabled={submitting}
              className="btn-sage"
            >
              {submitting ? 'Submitting...' : 'Submit Quiz'}
            </button>
          ) : (
            <button
              onClick={() => setCurrentQuestionIndex((prev) => Math.min(quiz.questions.length - 1, prev + 1))}
              className="btn-sage"
            >
              Next <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </main>
    </div>
  );
};

export default QuizAttempt;
