import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  Clock,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Send,
  AlertOctagon,
  AlertTriangle,
  Lock,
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
  const [timedOutQuestions, setTimedOutQuestions] = useState(new Set());
  const [maxReachedIndex, setMaxReachedIndex] = useState(0);
  const [timeoutNotice, setTimeoutNotice] = useState(null);

  const timerRef = useRef(null);
  const startTimeRef = useRef(Date.now());
  const timeoutNoticeTimeoutRef = useRef(null);

  useEffect(() => {
    fetchQuizData();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (timeoutNoticeTimeoutRef.current) clearTimeout(timeoutNoticeTimeoutRef.current);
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

  // Reset timer whenever moving between questions in per-question timer mode
  useEffect(() => {
    if (!quiz || alreadySubmitted || submissionResult) return;
    if (quiz.timerMode === 'perQuestion') {
      const perSecs = quiz.timePerQuestion || 60;
      setTimeLeft(perSecs);
    }
  }, [currentQuestionIndex, quiz?.timerMode, quiz?.timePerQuestion, alreadySubmitted, submissionResult]);

  // Timer interval effect
  useEffect(() => {
    if (!quiz || alreadySubmitted || submissionResult) return;

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [quiz, alreadySubmitted, submissionResult]);

  // Handle timeout triggering when timeLeft reaches 0
  useEffect(() => {
    if (timeLeft === 0 && !submitting && !alreadySubmitted && !submissionResult) {
      if (quiz?.timerMode === 'perQuestion') {
        handlePerQuestionTimeout();
      } else if (quiz?.timerMode === 'whole' || (quiz?.timeLimit && quiz?.timeLimit > 0)) {
        if (timerRef.current) clearInterval(timerRef.current);
        handleAutoSubmit();
      }
    }
  }, [timeLeft]);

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
    const timedOutIdx = currentQuestionIndex;

    // 1. Mark this question as timed out (permanently locked)
    setTimedOutQuestions((prev) => {
      const next = new Set(prev);
      next.add(timedOutIdx);
      return next;
    });

    // 2. Show brief notice to student
    if (timeoutNoticeTimeoutRef.current) clearTimeout(timeoutNoticeTimeoutRef.current);
    setTimeoutNotice(`Time expired for Question ${timedOutIdx + 1}! It is now locked.`);
    timeoutNoticeTimeoutRef.current = setTimeout(() => {
      setTimeoutNotice(null);
    }, 4500);

    // 3. Find next question to advance to
    let nextIdx = -1;
    for (let i = timedOutIdx + 1; i < quiz.questions.length; i++) {
      nextIdx = i;
      break;
    }

    if (nextIdx !== -1 && nextIdx < quiz.questions.length) {
      setCurrentQuestionIndex(nextIdx);
      setMaxReachedIndex((prev) => Math.max(prev, nextIdx));
      setTimeLeft(quiz.timePerQuestion || 60);
    } else {
      // Last question expired -> auto-submit
      if (timerRef.current) clearInterval(timerRef.current);
      submitAnswers(false);
    }
  };

  // Helper: Find previous question that was not locked due to timeout
  const getPreviousUnlockedIndex = () => {
    for (let i = currentQuestionIndex - 1; i >= 0; i--) {
      if (!timedOutQuestions.has(i)) {
        return i;
      }
    }
    return -1;
  };

  // Helper: Find next question that is not locked
  const getNextUnlockedIndex = () => {
    if (!quiz || !quiz.questions) return -1;
    for (let i = currentQuestionIndex + 1; i < quiz.questions.length; i++) {
      if (!timedOutQuestions.has(i)) {
        return i;
      }
    }
    return -1;
  };

  const canGoPrevious = getPreviousUnlockedIndex() !== -1;
  const isLastAvailableQuestion = getNextUnlockedIndex() === -1;

  const handlePrevious = () => {
    const prevIdx = getPreviousUnlockedIndex();
    if (prevIdx !== -1) {
      setCurrentQuestionIndex(prevIdx);
    }
  };

  const handleNext = () => {
    const nextIdx = getNextUnlockedIndex();
    if (nextIdx !== -1) {
      setCurrentQuestionIndex(nextIdx);
      setMaxReachedIndex((prev) => Math.max(prev, nextIdx));
      if (quiz.timerMode === 'perQuestion') {
        setTimeLeft(quiz.timePerQuestion || 60);
      }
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
    if (timedOutQuestions.has(currentQuestionIndex)) return;
    setAnswers((prev) => {
      if (prev[questionId] === value) {
        const next = { ...prev };
        delete next[questionId];
        return next;
      }
      return {
        ...prev,
        [questionId]: value,
      };
    });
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
      <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans">
        <Navbar />
        <div className="flex-1 flex items-center justify-center text-[#7D7067]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7A1F1F]"></div>
        </div>
      </div>
    );
  }

  if (alreadySubmitted || submissionResult) {
    const sub = submissionResult?.submission;
    const isDisqualified = submissionResult?.disqualified || sub?.disqualified;

    return (
      <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
        <Navbar />
        <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-12 flex items-center justify-center">
          <div className="p-8 bg-white text-center space-y-6 w-full border border-[#F2E6DF] shadow-md rounded-3xl">
            {isDisqualified ? (
              <div className="w-16 h-16 rounded-full bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7] flex items-center justify-center mx-auto">
                <AlertTriangle className="w-9 h-9" />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
            )}

            <div className="space-y-2">
              <h1 className={`text-2xl font-extrabold ${isDisqualified ? 'text-[#9B3C3C]' : 'text-[#33291F]'}`}>
                {isDisqualified
                  ? 'Tab Switching Detected!'
                  : submissionResult?.message || 'Quiz Submitted Successfully!'}
              </h1>
              
              {isDisqualified ? (
                <div className="p-4 bg-[#FDF2F2] border border-[#F8D7D7] rounded-2xl text-left space-y-2 text-xs text-[#9B3C3C]">
                  <p className="font-bold text-sm flex items-center gap-2">
                    <AlertOctagon className="w-5 h-5 shrink-0" />
                    You cannot change tabs during the quiz.
                  </p>
                  <p className="leading-relaxed">
                    Switching browser tabs or leaving the quiz window is strictly prohibited. Your quiz attempt has been auto-submitted and flagged.
                  </p>
                  <div className="pt-2 border-t border-[#F8D7D7] font-semibold text-[#9B3C3C]">
                    💡 <strong>Need a retake?</strong> Contact your teacher to clear this submission and allow a retake.
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#7D7067] font-medium">
                  Quiz retakes are locked. Your evaluated score is recorded.
                </p>
              )}
            </div>

            {!isDisqualified && sub && (
              <div className="p-4 bg-[#FFFBF8] border border-[#F2E6DF] rounded-2xl text-left space-y-2 text-xs">
                <div className="flex justify-between items-center font-extrabold text-sm">
                  <span className="text-[#7D7067]">Score Obtained:</span>
                  <span className="text-[#2E7D32] text-lg">
                    {sub.score} / {sub.totalMarks}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs font-medium text-[#7D7067]">
                  <span>Time Taken:</span>
                  <span>{Math.floor((sub.timeTaken || 0) / 60)}m {(sub.timeTaken || 0) % 60}s</span>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
              <button
                onClick={() => navigate('/student/dashboard')}
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-3 px-6 rounded-xl font-bold text-xs shadow-sm transition cursor-pointer"
              >
                Return to Dashboard
              </button>
              {!isDisqualified && (
                <button
                  onClick={() => navigate('/student/my-submissions')}
                  className="bg-white border border-[#F2E6DF] text-[#7A1F1F] hover:bg-[#FDF4F0] py-3 px-6 rounded-xl font-bold text-xs shadow-xs transition cursor-pointer"
                >
                  View My Submissions
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const currentQ = quiz.questions[currentQuestionIndex];
  const isCurrentTimedOut = timedOutQuestions.has(currentQuestionIndex);

  return (
    <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
      <Navbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 pb-24 md:pb-12">
        
        {/* Error Alert */}
        {submitError && (
          <div className="p-4 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] rounded-2xl text-xs flex items-center justify-between gap-3">
            <div>
              <strong>Submission Error:</strong> {submitError}
            </div>
            <button onClick={() => setSubmitError(null)} className="text-[#9B3C3C] font-bold hover:underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Timeout Notice Banner */}
        {timeoutNotice && (
          <div className="p-3.5 bg-[#FFF4E5] border border-[#FCD34D] text-[#B45309] rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-xs animate-fade-in">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0 text-[#D97706]" />
              <span>{timeoutNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setTimeoutNotice(null)}
              className="text-[#B45309] hover:underline text-[11px] font-extrabold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Quiz Header Card */}
        <div className="bg-white rounded-2xl border border-[#F2E6DF] shadow-sm p-5 sm:p-6 flex items-center justify-between gap-4 relative">
          <div className="space-y-1 max-w-md">
            <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#F5E0D8] inline-block">
              {quiz.subject || 'General'}
            </span>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#33291F] leading-snug">
              {quiz.title}
            </h1>
          </div>

          {/* Timer Pill */}
          {timeLeft !== null && (
            <div
              className={`px-3.5 py-1.5 rounded-full font-bold text-xs flex items-center gap-1.5 shadow-xs shrink-0 ${
                timeLeft < 60
                  ? 'bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7] animate-pulse'
                  : 'bg-[#FFF8EE] text-[#D97706] border border-[#FDE68A]'
              }`}
            >
              <Clock className="w-4 h-4 stroke-[2]" />
              <span className="font-mono text-sm tracking-wide">{formatTimer(timeLeft)}</span>
            </div>
          )}
        </div>

        {/* Question Index Progress Bubbles */}
        <div className="flex items-center justify-center gap-2 overflow-x-auto pb-2 scrollbar-none my-1">
          {quiz.questions.map((q, idx) => {
            const isAnswered = Boolean(answers[q._id]);
            const isCurrent = idx === currentQuestionIndex;
            const isTimedOut = timedOutQuestions.has(idx);
            const isAhead = quiz.timerMode === 'perQuestion' && idx > maxReachedIndex;
            const isClickDisabled = isTimedOut || isAhead;

            return (
              <button
                key={q._id}
                type="button"
                disabled={isClickDisabled}
                onClick={() => {
                  if (!isClickDisabled) {
                    setCurrentQuestionIndex(idx);
                  }
                }}
                title={
                  isTimedOut
                    ? `Question ${idx + 1} (Locked - Time Expired)`
                    : isAhead
                    ? `Question ${idx + 1} (Complete earlier questions first)`
                    : `Question ${idx + 1}`
                }
                className={`w-9 h-9 rounded-full font-extrabold text-xs flex items-center justify-center shrink-0 transition relative ${
                  isCurrent
                    ? 'bg-[#7A1F1F] text-white shadow-md scale-105 border-2 border-white'
                    : isTimedOut
                    ? 'bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7] opacity-60 cursor-not-allowed'
                    : isAhead
                    ? 'bg-[#F9F6F3] text-[#C4B7AC] border border-[#EADBCE] cursor-not-allowed opacity-50'
                    : isAnswered
                    ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] cursor-pointer hover:scale-105'
                    : 'bg-white text-[#7D7067] border border-[#F2E6DF] hover:border-[#7A1F1F] cursor-pointer'
                }`}
              >
                {isTimedOut ? (
                  <Lock className="w-3.5 h-3.5 stroke-[2.5]" />
                ) : (
                  idx + 1
                )}
              </button>
            );
          })}
        </div>

        {/* Question Card */}
        {currentQ && (
          <div className="bg-white rounded-2xl border border-[#F2E6DF] shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-[#F2E6DF] pb-3">
              <span className="font-extrabold text-[#7D7067] text-xs uppercase tracking-wider">
                Question {currentQuestionIndex + 1} of {quiz.questions.length}
              </span>
              <div className="flex items-center gap-2">
                <span className="bg-[#FFF8EE] text-[#D97706] border border-[#FDE68A] px-3 py-0.5 rounded-full text-xs font-extrabold">
                  {currentQ.marks || 1} Mark(s)
                </span>
                {Number(currentQ.negativeMarks) > 0 && (
                  <span
                    className="bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7] px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
                    title="Marks deducted if answered incorrectly (0 marks if left unattempted)"
                  >
                    -{currentQ.negativeMarks} Neg
                  </span>
                )}
              </div>
            </div>

            {isCurrentTimedOut && (
              <div className="p-3 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] rounded-xl text-xs font-bold flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Time has expired for this question. It is locked and cannot be answered.</span>
              </div>
            )}

            <h2 className="text-base sm:text-lg font-extrabold text-[#33291F] leading-relaxed">
              {currentQ.questionText}
            </h2>

            {/* Answer Options */}
            <div className={`space-y-3 pt-1 ${isCurrentTimedOut ? 'pointer-events-none opacity-60' : ''}`}>
              {currentQ.options?.map((opt, oIdx) => {
                const selected = answers[currentQ._id] === opt;
                const optionLetter = String.fromCharCode(65 + oIdx);

                return (
                  <div
                    key={oIdx}
                    onClick={() => handleSelectOption(currentQ._id, opt)}
                    className={`p-4 rounded-xl border transition cursor-pointer flex items-center gap-3.5 text-left ${
                      selected
                        ? 'border-[#7A1F1F] bg-[#FDF4F0] text-[#7A1F1F] font-bold shadow-xs'
                        : 'border-[#E8DCD5] bg-[#FFFBF8] hover:bg-white text-[#33291F] font-medium hover:border-[#7A1F1F]/50'
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                      selected ? 'border-[#7A1F1F]' : 'border-[#A09387]'
                    }`}>
                      {selected && <div className="w-2.5 h-2.5 rounded-full bg-[#7A1F1F]" />}
                    </div>
                    
                    <span className={`w-6 h-6 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 transition ${
                      selected ? 'bg-[#7A1F1F] text-white' : 'bg-[#F5F1EC] text-[#7D7067]'
                    }`}>
                      {optionLetter}
                    </span>

                    <span className="text-sm flex-1 leading-snug">{opt}</span>
                  </div>
                );
              })}
            </div>

            {/* Clear Choice / Leave Unattempted helper */}
            {answers[currentQ._id] && !isCurrentTimedOut && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAnswers((prev) => {
                      const next = { ...prev };
                      delete next[currentQ._id];
                      return next;
                    });
                  }}
                  className="text-xs font-bold text-[#7D7067] hover:text-[#9B3C3C] underline transition cursor-pointer"
                >
                  Clear choice (leave unattempted for 0 marks)
                </button>
              </div>
            )}
          </div>
        )}

        {/* Bottom Action Bar */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={handlePrevious}
            disabled={!canGoPrevious}
            className="text-xs font-bold text-[#7D7067] hover:text-[#7A1F1F] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-[#7D7067] flex items-center gap-1.5 py-2.5 px-4 rounded-xl border border-[#F2E6DF] bg-white transition cursor-pointer"
            title={!canGoPrevious ? 'Previous questions are locked or unavailable' : 'Previous question'}
          >
            <ArrowLeft className="w-4 h-4" /> Previous
          </button>

          {isLastAvailableQuestion ? (
            <button
              type="button"
              onClick={() => submitAnswers(false)}
              disabled={submitting}
              className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-2.5 px-6 rounded-xl font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting...' : 'Submit Quiz'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-2.5 px-6 rounded-xl font-bold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer"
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
