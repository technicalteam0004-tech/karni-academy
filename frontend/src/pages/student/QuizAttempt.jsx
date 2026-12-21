import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import { useAuth } from '../../context/AuthContext';
import {
  Clock,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Send,
  AlertOctagon,
  AlertTriangle,
  Lock,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { Skeleton, SkeletonCard } from '../../components/Skeleton';

const isPerQuestionTimerMode = (mode) => mode === 'perQuestion' || mode === 'perQuestionWithPrevious';
const isPrevEnabledMode = (mode) => mode === 'perQuestionWithPrevious';

const formatDurationShort = (totalSecs) => {
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  if (mins > 0 && secs > 0) return `${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m`;
  return `${secs}s`;
};

const QuizAttempt = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const storageKey = `quiz_draft_${id}_${user?._id || user?.id || 'student'}`;
  const legacyStorageKey = `quiz_session_${id}_${user?._id || user?.id || 'student'}`;

  const [quiz, setQuiz] = useState(null);
  const [isStarted, setIsStarted] = useState(false);
  const [startingQuiz, setStartingQuiz] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [examTimeLeft, setExamTimeLeft] = useState(null); // Whole exam timer (seconds)
  const [questionTimes, setQuestionTimes] = useState({}); // Approach B: { [qIdx]: secondsRemaining }
  const [timedOutQuestions, setTimedOutQuestions] = useState(new Set());
  const [maxReachedIndex, setMaxReachedIndex] = useState(0);
  const [timeoutNotice, setTimeoutNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const timerRef = useRef(null);
  const serverOffsetMsRef = useRef(0);
  const examEndTimeRef = useRef(null);
  const timeoutNoticeTimeoutRef = useRef(null);
  const lastViolationAtRef = useRef(0);
  const isRecordingViolationRef = useRef(false);
  const bubbleRefs = useRef({});

  // Synchronized refs to avoid stale closures in timers and unload handlers
  const answersRef = useRef(answers);
  const questionTimesRef = useRef(questionTimes);
  const timedOutQuestionsRef = useRef(timedOutQuestions);
  const currentQuestionIndexRef = useRef(currentQuestionIndex);
  const isStartedRef = useRef(isStarted);
  const isSubmittingOrSubmittedRef = useRef(false);
  const isUnloadingRef = useRef(false);
  const hasFetchedQuizRef = useRef(false);
  const idempotencyKeyRef = useRef(null);

  const getOrCreateIdempotencyKey = () => {
    if (idempotencyKeyRef.current) return idempotencyKeyRef.current;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.idempotencyKey) {
          idempotencyKeyRef.current = parsed.idempotencyKey;
          return idempotencyKeyRef.current;
        }
      }
    } catch {
      // Ignore storage parse error
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    idempotencyKeyRef.current = generated;
    return generated;
  };

  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { questionTimesRef.current = questionTimes; }, [questionTimes]);
  useEffect(() => { timedOutQuestionsRef.current = timedOutQuestions; }, [timedOutQuestions]);
  useEffect(() => {
    currentQuestionIndexRef.current = currentQuestionIndex;
    if (isStartedRef.current && bubbleRefs.current[currentQuestionIndex]) {
      bubbleRefs.current[currentQuestionIndex].scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [currentQuestionIndex]);
  useEffect(() => { isStartedRef.current = isStarted; }, [isStarted]);
  useEffect(() => {
    isSubmittingOrSubmittedRef.current = submitting || alreadySubmitted || Boolean(submissionResult);
  }, [submitting, alreadySubmitted, submissionResult]);

  // Persist non-authoritative answer draft to localStorage (timers come from server expiresAt)
  const saveSession = (overrides = {}) => {
    if (!isStartedRef.current || isSubmittingOrSubmittedRef.current) return;
    try {
      const draftData = {
        quizId: id,
        idempotencyKey: getOrCreateIdempotencyKey(),
        currentQuestionIndex: overrides.currentQuestionIndex !== undefined ? overrides.currentQuestionIndex : currentQuestionIndexRef.current,
        answers: overrides.answers !== undefined ? overrides.answers : answersRef.current,
        timedOutQuestions: Array.from(overrides.timedOutQuestions !== undefined ? overrides.timedOutQuestions : timedOutQuestionsRef.current),
        questionTimes: overrides.questionTimes !== undefined ? overrides.questionTimes : questionTimesRef.current,
        lastActiveTimestamp: Date.now(),
      };
      localStorage.setItem(storageKey, JSON.stringify(draftData));
    } catch (e) {
      console.warn('Failed to save quiz draft to localStorage:', e);
    }
  };

  // Safe window unload listener so refresh doesn't trigger tab-switch disqualification
  useEffect(() => {
    const handleBeforeUnload = () => {
      isUnloadingRef.current = true;
      saveSession();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [storageKey]);

  useEffect(() => {
    if (hasFetchedQuizRef.current) return;
    hasFetchedQuizRef.current = true;
    fetchQuizData();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (timeoutNoticeTimeoutRef.current) clearTimeout(timeoutNoticeTimeoutRef.current);
    };
  }, [id]);

  const computeServerOffset = (res) => {
    const serverTimeRaw = res?.data?.serverTime || res?.headers?.date;
    if (serverTimeRaw) {
      const parsed = new Date(serverTimeRaw).getTime();
      if (!Number.isNaN(parsed)) {
        serverOffsetMsRef.current = parsed - Date.now();
      }
    }
  };

  const fetchQuizData = async () => {
    try {
      setLoading(true);
      // Add 0-1500ms random jitter when entering a fresh exam window to stagger bursts
      if (!localStorage.getItem(storageKey)) {
        await new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 1500)));
      }
      const res = await api.get(`/quiz/${id}`);
      const quizData = res.data;
      computeServerOffset(res);
      localStorage.removeItem(legacyStorageKey);

      if (quizData.hasSubmitted) {
        localStorage.removeItem(storageKey);
        setAlreadySubmitted(true);
        setSubmissionResult({
          message: quizData.submission?.disqualified
            ? 'Your attempt was disqualified due to exam rule violations.'
            : 'You have already completed this quiz.',
          disqualified: Boolean(quizData.submission?.disqualified),
          submission: quizData.submission,
        });
        setLoading(false);
        return;
      }

      if (quizData.attempt?.status === 'disqualified') {
        localStorage.removeItem(storageKey);
        setSubmissionResult({
          message: 'Your attempt was disqualified due to exam rule violations.',
          disqualified: true,
          submission: null,
        });
        setLoading(false);
        return;
      }

      setQuiz(quizData);

      // Resume server-authoritative in-progress attempt on page refresh
      if (quizData.attempt?.status === 'in_progress' && quizData.attempt?.expiresAt) {
        const localDeadlineMs = new Date(quizData.attempt.expiresAt).getTime() - serverOffsetMsRef.current;
        const now = Date.now();
        const remainingExam = Math.round((localDeadlineMs - now) / 1000);

        let saved = {};
        const savedRaw = localStorage.getItem(storageKey);
        if (savedRaw) {
          try {
            saved = JSON.parse(savedRaw) || {};
          } catch {
            saved = {};
          }
        }
        const restoredAnswers = saved.answers || {};

        if (remainingExam <= 0) {
          localStorage.removeItem(storageKey);
          setAnswers(restoredAnswers);
          answersRef.current = restoredAnswers;
          setIsStarted(true);
          isStartedRef.current = true;
          submitAnswers(false, restoredAnswers);
          setLoading(false);
          return;
        }

        examEndTimeRef.current = localDeadlineMs;
        setExamTimeLeft(remainingExam);
        setAnswers(restoredAnswers);
        answersRef.current = restoredAnswers;

        const allowPrevMode = isPrevEnabledMode(quizData.timerMode);
        const restoredTimedOut = allowPrevMode ? new Set() : new Set(saved.timedOutQuestions || []);

        const defaultPerQ = quizData.timePerQuestion || 60;
        const restoredQTimes = { ...(saved.questionTimes || {}) };
        quizData.questions?.forEach((_, idx) => {
          if (restoredQTimes[idx] === undefined) {
            restoredQTimes[idx] = defaultPerQ;
          }
        });

        const elapsedWhileRefresh = saved.lastActiveTimestamp
          ? Math.max(0, Math.round((now - saved.lastActiveTimestamp) / 1000))
          : 0;
        const activeIdx = saved.currentQuestionIndex || 0;
        const currentRem = restoredQTimes[activeIdx] !== undefined ? restoredQTimes[activeIdx] : defaultPerQ;
        const adjustedRem = Math.max(0, currentRem - elapsedWhileRefresh);
        restoredQTimes[activeIdx] = adjustedRem;

        if (adjustedRem <= 0 && !allowPrevMode) {
          restoredTimedOut.add(activeIdx);
        }

        setQuestionTimes(restoredQTimes);
        questionTimesRef.current = restoredQTimes;
        setTimedOutQuestions(restoredTimedOut);
        timedOutQuestionsRef.current = restoredTimedOut;

        let targetIdx = activeIdx;
        if (!allowPrevMode && restoredTimedOut.has(targetIdx)) {
          const nextUnlocked = quizData.questions?.findIndex((_, idx) => !restoredTimedOut.has(idx) && idx >= activeIdx);
          targetIdx = nextUnlocked !== -1 ? nextUnlocked : (quizData.questions?.findIndex((_, idx) => !restoredTimedOut.has(idx)) ?? 0);
        }

        setCurrentQuestionIndex(targetIdx);
        currentQuestionIndexRef.current = targetIdx;
        setMaxReachedIndex(targetIdx);

        setIsStarted(true);
        isStartedRef.current = true;
      }
    } catch (err) {
      console.error('Failed to load quiz attempt:', err);
      const msg = err.response?.data?.message || err.message || 'Failed to load quiz';
      setSubmitError(`Load Error: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const handleStartQuiz = async () => {
    if (!quiz || startingQuiz) return;
    try {
      setStartingQuiz(true);
      setSubmitError(null);
      const res = await api.post(`/quiz/${id}/start`);
      computeServerOffset(res);

      const { attempt, questions } = res.data;
      const updatedQuiz = {
        ...quiz,
        questions: Array.isArray(questions) ? questions : quiz.questions,
        attempt,
      };
      setQuiz(updatedQuiz);

      const localDeadlineMs = new Date(attempt.expiresAt).getTime() - serverOffsetMsRef.current;
      const remainingExamSecs = Math.max(1, Math.round((localDeadlineMs - Date.now()) / 1000));
      examEndTimeRef.current = localDeadlineMs;
      setExamTimeLeft(remainingExamSecs);

      const defaultPerQ = Number(updatedQuiz.timePerQuestion) || 60;
      const initialQTimes = {};
      updatedQuiz.questions?.forEach((_, idx) => {
        initialQTimes[idx] = defaultPerQ;
      });

      setQuestionTimes(initialQTimes);
      questionTimesRef.current = initialQTimes;
      setTimedOutQuestions(new Set());
      timedOutQuestionsRef.current = new Set();
      setCurrentQuestionIndex(0);
      currentQuestionIndexRef.current = 0;
      setMaxReachedIndex(0);

      setIsStarted(true);
      isStartedRef.current = true;

      localStorage.setItem(
        storageKey,
        JSON.stringify({
          quizId: id,
          currentQuestionIndex: 0,
          answers: {},
          timedOutQuestions: [],
          questionTimes: initialQTimes,
          lastActiveTimestamp: Date.now(),
        })
      );
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to start quiz';
      if (err.response?.status === 409 && err.response?.data?.submission) {
        setAlreadySubmitted(true);
        setSubmissionResult({
          message: msg,
          submission: err.response.data.submission,
        });
        return;
      }
      setSubmitError(msg);
    } finally {
      setStartingQuiz(false);
    }
  };

  // Unified Timer Ticker: Whole Exam + Individual Question (Approach B)
  useEffect(() => {
    if (!isStarted || !quiz || alreadySubmitted || submissionResult) return;

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      if (isSubmittingOrSubmittedRef.current) {
        clearInterval(timerRef.current);
        return;
      }

      const now = Date.now();

      // 1. Whole Exam Countdown (never resets on page refresh)
      let remainingExam = 0;
      if (examEndTimeRef.current) {
        remainingExam = Math.max(0, Math.round((examEndTimeRef.current - now) / 1000));
        setExamTimeLeft(remainingExam);
      }

      if (examEndTimeRef.current && remainingExam <= 0) {
        clearInterval(timerRef.current);
        handleAutoSubmit('Whole exam time limit expired! Auto-submitting your quiz responses...');
        return;
      }

      // 2. Individual Question Countdown (in 'perQuestion' and 'perQuestionWithPrevious' modes)
      if (isPerQuestionTimerMode(quiz?.timerMode)) {
        const allowPrevMode = isPrevEnabledMode(quiz?.timerMode);
        const currentIdx = currentQuestionIndexRef.current;
        const currentTimes = { ...questionTimesRef.current };
        const defaultPerQ = Number(quiz?.timePerQuestion) || 60;
        const currentQRemaining = currentTimes[currentIdx] !== undefined ? currentTimes[currentIdx] : defaultPerQ;

        if (allowPrevMode) {
          // Per-Question Timer with Previous Enabled: auto-advance once when 1 -> 0, but never lock
          if (currentQRemaining > 1) {
            const nextQSecs = currentQRemaining - 1;
            currentTimes[currentIdx] = nextQSecs;
            setQuestionTimes(currentTimes);
            questionTimesRef.current = currentTimes;
            saveSession({ questionTimes: currentTimes });
          } else if (currentQRemaining === 1) {
            currentTimes[currentIdx] = 0;
            setQuestionTimes(currentTimes);
            questionTimesRef.current = currentTimes;
            handleQuestionAutoAdvance(currentIdx, currentTimes);
          }
          // If already 0 (student navigated back via Previous), leave at 00:00 so overall exam timer governs finish
        } else if (currentQRemaining <= 1) {
          // Strict perQuestion mode: lock question when timed out
          currentTimes[currentIdx] = 0;
          setQuestionTimes(currentTimes);
          questionTimesRef.current = currentTimes;

          handleQuestionTimeout(currentIdx, currentTimes);
        } else {
          const nextQSecs = currentQRemaining - 1;
          currentTimes[currentIdx] = nextQSecs;
          setQuestionTimes(currentTimes);
          questionTimesRef.current = currentTimes;

          // Persist session state
          saveSession({ questionTimes: currentTimes });
        }
      }
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isStarted, quiz, alreadySubmitted, submissionResult]);

  // Tab switch & window blur detection (Page Visibility API + Window Blur for floating overlays)
  useEffect(() => {
    if (!quiz || !isStarted || alreadySubmitted || submissionResult) return;

    const handleVisibilityChange = () => {
      if (isUnloadingRef.current) return;
      if (document.hidden) {
        handleDisqualification('You were disqualified for switching tabs or leaving the exam screen!');
      }
    };

    const handleWindowBlur = () => {
      if (isUnloadingRef.current) return;
      // Catches Google Assistant, split screen, notification shade, or floating overlays
      handleDisqualification('You were disqualified for leaving the exam window or opening an external overlay!');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [quiz, isStarted, alreadySubmitted, submissionResult, answers]);

  // Anti-cheating: Prevent selection, copying, and long-press / right-click context menu
  useEffect(() => {
    if (!quiz || !isStarted || alreadySubmitted || submissionResult) return;

    const preventAction = (e) => {
      e.preventDefault();
      return false;
    };

    document.addEventListener('contextmenu', preventAction);
    document.addEventListener('copy', preventAction);
    document.addEventListener('cut', preventAction);
    document.addEventListener('paste', preventAction);
    document.addEventListener('selectstart', preventAction);
    document.addEventListener('dragstart', preventAction);

    return () => {
      document.removeEventListener('contextmenu', preventAction);
      document.removeEventListener('copy', preventAction);
      document.removeEventListener('cut', preventAction);
      document.removeEventListener('paste', preventAction);
      document.removeEventListener('selectstart', preventAction);
      document.removeEventListener('dragstart', preventAction);
    };
  }, [quiz, isStarted, alreadySubmitted, submissionResult]);

  const handleQuestionAutoAdvance = (finishedIdx, updatedTimes = null) => {
    if (!quiz || !quiz.questions) return;

    const nextIdx = finishedIdx + 1;
    if (timeoutNoticeTimeoutRef.current) clearTimeout(timeoutNoticeTimeoutRef.current);

    if (nextIdx < quiz.questions.length) {
      setTimeoutNotice(
        `Time up for Question ${finishedIdx + 1} — moved to Question ${nextIdx + 1}. You can still revisit it using Previous.`
      );
      setCurrentQuestionIndex(nextIdx);
      currentQuestionIndexRef.current = nextIdx;
      setMaxReachedIndex((prev) => Math.max(prev, nextIdx));
      saveSession({
        currentQuestionIndex: nextIdx,
        questionTimes: updatedTimes || questionTimesRef.current,
      });
    } else {
      setTimeoutNotice(
        `Question ${finishedIdx + 1} timer ended. You can review answers or submit before the overall exam timer ends.`
      );
      saveSession({
        questionTimes: updatedTimes || questionTimesRef.current,
      });
    }

    timeoutNoticeTimeoutRef.current = setTimeout(() => {
      setTimeoutNotice(null);
    }, 4500);
  };

  const handleQuestionTimeout = (timedOutIdx, updatedTimes = null) => {
    if (!quiz || !quiz.questions) return;

    // 1. Mark this question as timed out (permanently locked)
    const nextTimedOut = new Set(timedOutQuestionsRef.current);
    nextTimedOut.add(timedOutIdx);
    setTimedOutQuestions(nextTimedOut);
    timedOutQuestionsRef.current = nextTimedOut;

    // 2. Show brief notice to student
    if (timeoutNoticeTimeoutRef.current) clearTimeout(timeoutNoticeTimeoutRef.current);
    setTimeoutNotice(`Time expired for Question ${timedOutIdx + 1}! It is now locked.`);
    timeoutNoticeTimeoutRef.current = setTimeout(() => {
      setTimeoutNotice(null);
    }, 4500);

    // 3. Find next question to advance to (cannot be an expired question)
    let nextIdx = -1;
    for (let i = timedOutIdx + 1; i < quiz.questions.length; i++) {
      if (!nextTimedOut.has(i)) {
        nextIdx = i;
        break;
      }
    }
    // If none ahead, wrap to earliest unlocked question
    if (nextIdx === -1) {
      for (let i = 0; i < timedOutIdx; i++) {
        if (!nextTimedOut.has(i)) {
          nextIdx = i;
          break;
        }
      }
    }

    if (nextIdx !== -1 && nextIdx < quiz.questions.length) {
      setCurrentQuestionIndex(nextIdx);
      currentQuestionIndexRef.current = nextIdx;
      setMaxReachedIndex((prev) => Math.max(prev, nextIdx));
      saveSession({
        currentQuestionIndex: nextIdx,
        timedOutQuestions: nextTimedOut,
        questionTimes: updatedTimes || questionTimesRef.current,
      });
    } else {
      // All questions expired -> auto-submit
      if (timerRef.current) clearInterval(timerRef.current);
      handleAutoSubmit('All questions have reached their time limits. Auto-submitting quiz...');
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
      currentQuestionIndexRef.current = prevIdx;
      saveSession({ currentQuestionIndex: prevIdx });
    }
  };

  const handleNext = () => {
    const nextIdx = getNextUnlockedIndex();
    if (nextIdx !== -1) {
      setCurrentQuestionIndex(nextIdx);
      currentQuestionIndexRef.current = nextIdx;
      setMaxReachedIndex((prev) => Math.max(prev, nextIdx));
      saveSession({ currentQuestionIndex: nextIdx });
    }
  };

  const handleDisqualification = async (reason = 'Leaving the exam screen or switching tabs is prohibited!') => {
    if (isSubmittingOrSubmittedRef.current || isRecordingViolationRef.current) return;
    const now = Date.now();
    if (now - lastViolationAtRef.current < 1500) return;
    lastViolationAtRef.current = now;
    isRecordingViolationRef.current = true;

    try {
      const formattedAnswers = Object.entries(answersRef.current || {}).map(([qId, ansGiven]) => ({
        questionId: qId,
        answerGiven: ansGiven,
      }));

      const res = await api.post(`/quiz/${id}/violation`, {
        answers: formattedAnswers,
      });

      if (res.data?.disqualified) {
        isSubmittingOrSubmittedRef.current = true;
        if (timerRef.current) clearInterval(timerRef.current);
        localStorage.removeItem(storageKey);
        localStorage.removeItem(legacyStorageKey);
        setSubmissionResult({
          message: reason,
          disqualified: true,
          submission: res.data.submission || null,
        });
      } else {
        if (timeoutNoticeTimeoutRef.current) clearTimeout(timeoutNoticeTimeoutRef.current);
        setTimeoutNotice(
          `Warning ${res.data?.violationsCount || 1}/${res.data?.maxViolations || 3}: ${reason} (${res.data?.remainingWarnings ?? 0} warning(s) left before disqualification).`
        );
        timeoutNoticeTimeoutRef.current = setTimeout(() => {
          setTimeoutNotice(null);
        }, 6000);
      }
    } catch (err) {
      console.error('Error recording exam violation:', err);
    } finally {
      isRecordingViolationRef.current = false;
    }
  };

  const handleSelectOption = (questionId, value) => {
    if (timedOutQuestions.has(currentQuestionIndex)) return;
    setAnswers((prev) => {
      let nextAnswers;
      if (prev[questionId] === value) {
        nextAnswers = { ...prev };
        delete nextAnswers[questionId];
      } else {
        nextAnswers = {
          ...prev,
          [questionId]: value,
        };
      }
      answersRef.current = nextAnswers;
      saveSession({ answers: nextAnswers });
      return nextAnswers;
    });
  };

  const handleAutoSubmit = (message = 'Time limit expired! Auto-submitting your quiz responses...') => {
    alert(message);
    submitAnswers(false);
  };

  const submitAnswers = async (_isDisqualified = false, customAnswers = null) => {
    if (isSubmittingOrSubmittedRef.current) return;
    isSubmittingOrSubmittedRef.current = true;

    try {
      setSubmitting(true);
      setSubmitError(null);
      if (timerRef.current) clearInterval(timerRef.current);

      const effectiveAnswers = customAnswers || answersRef.current || {};
      const formattedAnswers = Object.entries(effectiveAnswers).map(([qId, ansGiven]) => ({
        questionId: qId,
        answerGiven: ansGiven,
      }));
      const idempotencyKey = getOrCreateIdempotencyKey();

      const res = await api.post(
        `/quiz/${id}/submit`,
        { answers: formattedAnswers },
        { headers: { 'Idempotency-Key': idempotencyKey } }
      );

      // Keep answers + idempotencyKey in localStorage until server confirms save
      localStorage.removeItem(storageKey);
      localStorage.removeItem(legacyStorageKey);
      setSubmissionResult(res.data);
    } catch (err) {
      isSubmittingOrSubmittedRef.current = false;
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
    if (seconds === null || seconds === undefined) return '00:00';
    const s = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const currentQuestionTimeLeft =
    questionTimes[currentQuestionIndex] !== undefined
      ? questionTimes[currentQuestionIndex]
      : (quiz?.timePerQuestion || 60);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans">
        <Navbar />
        <div className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          <SkeletonCard />
          <div className="bg-white p-6 rounded-2xl border border-[#F2E6DF] space-y-4">
            <Skeleton className="w-1/3 h-5" />
            <Skeleton className="w-full h-12" />
            <Skeleton className="w-full h-12" />
            <Skeleton className="w-full h-12" />
          </div>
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
                  onClick={() => navigate(`/student/my-submissions?tab=submissions&quizId=${id}`)}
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

  // Pre-Quiz Instructions Screen (shown to the student BEFORE giving the quiz)
  if (!isStarted) {
    const totalMarks = quiz.questions?.reduce((sum, q) => sum + (Number(q.marks) || 1), 0) || 0;
    const hasNegativeMarks = quiz.questions?.some((q) => Number(q.negativeMarks) > 0);

    return (
      <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
        <Navbar />

        <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-24 md:pb-12">
          {/* Back to Dashboard */}
          <button
            onClick={() => navigate('/student/dashboard')}
            className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>

          {/* Instructions Card */}
          <div className="bg-white rounded-3xl border border-[#F2E6DF] shadow-sm p-6 sm:p-8 space-y-6">
            
            {/* Top Badges & Title */}
            <div className="border-b border-[#F2E6DF] pb-5 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border border-[#F5E0D8]">
                  {quiz.subject || 'GENERAL'}
                </span>
                <span className="bg-[#FFF8EE] text-[#D97706] px-3 py-1 rounded-full text-xs font-bold border border-[#FDE68A] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#D97706]" />
                  {quiz.timerMode === 'perQuestionWithPrevious'
                    ? `${quiz.timePerQuestion || 60}s/Q • ${formatDurationShort((quiz.questions?.length || 1) * (quiz.timePerQuestion || 60))} Total`
                    : quiz.timerMode === 'perQuestion'
                    ? `${quiz.timePerQuestion || 60}s per Question`
                    : quiz.timeLimit
                    ? `${quiz.timeLimit} Mins Duration`
                    : 'Unlimited Time'}
                </span>
                {hasNegativeMarks && (
                  <span className="bg-[#FDF2F2] text-[#9B3C3C] px-3 py-1 rounded-full text-xs font-extrabold border border-[#F8D7D7]">
                    Negative Marking Applicable
                  </span>
                )}
              </div>

              <h1 className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#33291F] leading-tight">
                {quiz.title}
              </h1>
            </div>

            {/* Quick Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3.5 bg-[#FFFBF8] rounded-2xl border border-[#F2E6DF]">
                <span className="text-[11px] font-bold text-[#7D7067] uppercase tracking-wider block">Questions</span>
                <span className="text-xl font-extrabold text-[#7A1F1F]">{quiz.questions?.length || 0}</span>
              </div>
              <div className="p-3.5 bg-[#FFFBF8] rounded-2xl border border-[#F2E6DF]">
                <span className="text-[11px] font-bold text-[#7D7067] uppercase tracking-wider block">Total Marks</span>
                <span className="text-xl font-extrabold text-[#33291F]">{totalMarks}</span>
              </div>
              <div className="p-3.5 bg-[#FFFBF8] rounded-2xl border border-[#F2E6DF]">
                <span className="text-[11px] font-bold text-[#7D7067] uppercase tracking-wider block">Duration</span>
                <span className="text-xl font-extrabold text-[#33291F]">
                  {quiz.timerMode === 'perQuestionWithPrevious'
                    ? formatDurationShort((quiz.questions?.length || 1) * (quiz.timePerQuestion || 60))
                    : quiz.timerMode === 'perQuestion'
                    ? `${quiz.timePerQuestion || 60}s/Q`
                    : quiz.timeLimit
                    ? `${quiz.timeLimit}m`
                    : '∞'}
                </span>
              </div>
              <div className="p-3.5 bg-[#FFFBF8] rounded-2xl border border-[#F2E6DF]">
                <span className="text-[11px] font-bold text-[#7D7067] uppercase tracking-wider block">Timer Mode</span>
                <span className="text-xs font-extrabold text-[#D97706] block mt-1.5">
                  {quiz.timerMode === 'perQuestionWithPrevious'
                    ? 'Per-Q (Prev Enabled)'
                    : quiz.timerMode === 'perQuestion'
                    ? 'Per-Question'
                    : 'Whole Quiz'}
                </span>
              </div>
            </div>

            {/* Teacher's Specific Quiz Instructions (Only shown if teacher provided instructions) */}
            {Boolean(quiz.description && quiz.description.trim()) && (
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-[#7D7067] uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#7A1F1F]" /> Instructions
                </h3>
                
                <div className="p-5 bg-[#FFFBF8] border border-[#E8DCD5] rounded-2xl text-xs sm:text-sm text-[#33291F] font-medium leading-relaxed whitespace-pre-line shadow-2xs">
                  <p>{quiz.description.trim()}</p>
                </div>
              </div>
            )}

            {/* Examination Rules & Anti-Cheating Warnings */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold text-[#7D7067] uppercase tracking-wider flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-[#D97706]" /> Examination Rules (Please Read Carefully)
              </h3>
              
              <ul className="space-y-2 text-xs text-[#7D7067] font-medium p-4 bg-[#FFFBF8] border border-[#F2E6DF] rounded-2xl">
                <li className="flex items-start gap-2">
                  <span className="text-red-600 font-bold text-sm leading-none">•</span>
                  <span>
                    <strong className="text-[#33291F]">No Tab-Switching or Minimizing:</strong> Switching tabs, switching to other apps, opening notifications, or using split-screen will cause <strong className="text-red-700">immediate disqualification</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#D97706] font-bold text-sm leading-none">•</span>
                  <span>
                    <strong className="text-[#33291F]">Automated Timer:</strong> The countdown timer will start immediately when you click the Start Quiz button below. When the timer hits 0, your answers are submitted automatically.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#D97706] font-bold text-sm leading-none">•</span>
                  <span>
                    <strong className="text-[#33291F]">Do Not Refresh:</strong> Do not reload the page or click back in the browser while attempting the quiz.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#2E7D32] font-bold text-sm leading-none">•</span>
                  <span>
                    <strong className="text-[#33291F]">One-Time Attempt:</strong> You can only submit this quiz once. Double-check all answers before submitting.
                  </span>
                </li>
              </ul>
            </div>

            {/* Start Button */}
            <div className="pt-4 border-t border-[#F2E6DF] flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-xs text-[#7D7067] font-medium">
                Ensure you have a stable internet connection before beginning.
              </span>
              <button
                type="button"
                disabled={startingQuiz}
                onClick={handleStartQuiz}
                className="w-full sm:w-auto bg-[#7A1F1F] hover:bg-[#611616] disabled:opacity-60 text-white px-8 py-3.5 rounded-xl font-extrabold text-xs shadow-md transition cursor-pointer flex items-center justify-center gap-2"
              >
                {startingQuiz ? 'Starting...' : 'Start Quiz'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>

          </div>
        </main>
      </div>
    );
  }

  const currentQ = quiz.questions[currentQuestionIndex];
  const isCurrentTimedOut = timedOutQuestions.has(currentQuestionIndex);

  return (
    <div
      className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F] select-none no-select-exam"
      style={{
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
      }}
    >
      <Navbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-4 pb-24 md:pb-12">
        
        {/* Saving Answers Notice (persisted in localStorage until confirmed) */}
        {submitting && (
          <div className="p-4 bg-[#FFF8EE] border border-[#FDE68A] text-[#92400E] rounded-2xl text-xs font-bold shadow-xs">
            Saving your answers… do not close this page.
          </div>
        )}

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
        <div className="bg-white rounded-2xl border border-[#F2E6DF] shadow-sm p-4 sm:p-5 space-y-2.5 relative">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="bg-[#FDF4F0] text-[#7A1F1F] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border border-[#F5E0D8] inline-block">
                {quiz.subject || 'General'}
              </span>
              <h1 className="text-base sm:text-xl font-extrabold text-[#33291F] leading-snug truncate">
                {quiz.title}
              </h1>
            </div>

            {/* Timer Badge: Mode-specific display */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Whole-Quiz / Overall Countable Exam Timer: Shown in 'whole' and 'perQuestionWithPrevious' */}
              {quiz.timerMode !== 'perQuestion' && examTimeLeft !== null && (
                <div
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-2xs border transition ${
                    examTimeLeft < 60
                      ? 'bg-[#FDF2F2] text-[#9B3C3C] border-[#F8D7D7] animate-pulse'
                      : 'bg-[#FFF8EE] text-[#D97706] border-[#FDE68A]'
                  }`}
                  title="Total Exam Remaining Time (Persistent across page refresh)"
                >
                  <Clock className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                  <div className="flex flex-col text-left leading-none">
                    <span className="text-[9px] uppercase tracking-wider font-extrabold opacity-75">Exam Time</span>
                    <span className="font-mono text-xs sm:text-sm font-extrabold tracking-wide mt-0.5">
                      {formatTimer(examTimeLeft)}
                    </span>
                  </div>
                </div>
              )}

              {/* Per-Question Timer: Shown in 'perQuestion' and 'perQuestionWithPrevious' */}
              {isPerQuestionTimerMode(quiz.timerMode) && currentQuestionTimeLeft !== null && (
                <div
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-2xs border transition ${
                    currentQuestionTimeLeft <= 15
                      ? 'bg-[#FDF2F2] text-[#9B3C3C] border-[#F8D7D7] animate-pulse'
                      : 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]'
                  }`}
                  title={`Question ${currentQuestionIndex + 1} Remaining Time`}
                >
                  <Clock className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                  <div className="flex flex-col text-left leading-none">
                    <span className="text-[9px] uppercase tracking-wider font-extrabold opacity-75">
                      Q{currentQuestionIndex + 1} Time
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-extrabold tracking-wide mt-0.5">
                      {formatTimer(currentQuestionTimeLeft)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Instructions note on active exam screen if description exists */}
          {Boolean(quiz.description && quiz.description.trim()) && (
            <div className="p-2.5 bg-[#FFFBF8] border border-[#F2E6DF] rounded-xl text-xs text-[#7D7067] leading-relaxed">
              <span className="font-extrabold text-[#7A1F1F] text-[10px] uppercase tracking-wider block mb-0.5">
                Instructions:
              </span>
              <p className="whitespace-pre-line text-[#33291F] font-medium leading-relaxed">{quiz.description.trim()}</p>
            </div>
          )}
        </div>

        {/* Question Index Progress Bubbles (Starts cleanly from 1 and scrolls smoothly) */}
        <div className="w-full overflow-x-auto pb-1 touch-pan-x">
          <div className="flex items-center gap-2 w-max mx-auto px-1 py-1">
            {quiz.questions.map((q, idx) => {
              const isAnswered = Boolean(answers[q._id]);
              const isCurrent = idx === currentQuestionIndex;
              const isTimedOut = timedOutQuestions.has(idx);
              const isClickDisabled = isTimedOut;

              return (
                <button
                  key={q._id}
                  ref={(el) => { bubbleRefs.current[idx] = el; }}
                  type="button"
                  disabled={isClickDisabled}
                  onClick={() => {
                    if (!isClickDisabled) {
                      setCurrentQuestionIndex(idx);
                      currentQuestionIndexRef.current = idx;
                      saveSession({ currentQuestionIndex: idx });
                    }
                  }}
                  title={
                    isTimedOut
                      ? `Question ${idx + 1} (Locked - Time Expired)`
                      : `Question ${idx + 1}`
                  }
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full font-extrabold text-xs flex items-center justify-center shrink-0 transition relative ${
                    isCurrent
                      ? 'bg-[#7A1F1F] text-white shadow-md scale-105 ring-2 ring-[#7A1F1F]/25'
                      : isTimedOut
                      ? 'bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7] opacity-60 cursor-not-allowed'
                      : isAnswered
                      ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] cursor-pointer hover:scale-105'
                      : 'bg-white text-[#7D7067] border border-[#E8DCD5] hover:border-[#7A1F1F] cursor-pointer'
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
        </div>

        {/* Question Card */}
        {currentQ && (
          <div
            className="bg-white rounded-2xl border border-[#F2E6DF] shadow-sm p-4 sm:p-6 space-y-4 select-none no-select-exam"
            style={{
              WebkitTouchCallout: 'none',
              WebkitUserSelect: 'none',
              userSelect: 'none',
            }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#F2E6DF] pb-3">
              <span className="font-extrabold text-[#7D7067] text-xs uppercase tracking-wider whitespace-nowrap">
                Question {currentQuestionIndex + 1} of {quiz.questions.length}
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="bg-[#FFF8EE] text-[#D97706] border border-[#FDE68A] px-2.5 py-0.5 rounded-full text-[11px] font-extrabold whitespace-nowrap">
                  +{currentQ.marks || 1} {Number(currentQ.marks || 1) === 1 ? 'Mark' : 'Marks'}
                </span>
                {Number(currentQ.negativeMarks) > 0 && (
                  <span
                    className="bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7] px-2.5 py-0.5 rounded-full text-[11px] font-extrabold whitespace-nowrap"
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

            <h2
              className="text-[15px] sm:text-lg font-extrabold text-[#33291F] leading-relaxed select-none no-select-exam"
              style={{
                WebkitTouchCallout: 'none',
                WebkitUserSelect: 'none',
                userSelect: 'none',
              }}
            >
              {currentQ.questionText}
            </h2>

            {/* Answer Options */}
            <div className={`space-y-2.5 pt-0.5 select-none no-select-exam ${isCurrentTimedOut ? 'pointer-events-none opacity-60' : ''}`}>
              {currentQ.options?.map((opt, oIdx) => {
                const selected = answers[currentQ._id] === opt;
                const optionLetter = String.fromCharCode(65 + oIdx);

                return (
                  <div
                    key={oIdx}
                    onClick={() => handleSelectOption(currentQ._id, opt)}
                    className={`p-3 sm:p-3.5 rounded-xl border transition cursor-pointer flex items-center gap-3 text-left ${
                      selected
                        ? 'border-[#7A1F1F] bg-[#FDF4F0] text-[#7A1F1F] font-bold shadow-2xs'
                        : 'border-[#E8DCD5] bg-[#FFFBF8] hover:bg-white text-[#33291F] font-medium hover:border-[#7A1F1F]/50'
                    }`}
                  >
                    <div className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                      selected ? 'border-[#7A1F1F]' : 'border-[#A09387]'
                    }`}>
                      {selected && <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#7A1F1F]" />}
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
                      answersRef.current = next;
                      saveSession({ answers: next });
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
