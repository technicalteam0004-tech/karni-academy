import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  Award,
  Clock,
  Calendar,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  BookOpen,
  AlertOctagon,
  HelpCircle,
  ArrowRight,
  FileText,
  Eye,
  Calculator,
  Atom,
  Microscope,
} from 'lucide-react';
import { SkeletonGrid } from '../../components/Skeleton';
import clientCache from '../../services/clientCache';

const StudentSubmissions = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryTab = new URLSearchParams(location.search).get('tab');
  const [activeTab, setActiveTab] = useState(queryTab || location.state?.tab || 'quizzes'); // 'quizzes' | 'submissions'
  const [quizzes, setQuizzes] = useState(() => clientCache.get('student_quizzes') || []);
  const [submissions, setSubmissions] = useState(() => clientCache.get('student_submissions') || []);
  const [loading, setLoading] = useState(() => !clientCache.has('student_quizzes'));
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tabParam = params.get('tab');
    const targetQuizId = params.get('quizId') || location.state?.quizId;

    if (tabParam && (tabParam === 'quizzes' || tabParam === 'submissions')) {
      setActiveTab(tabParam);
    } else if (location.state?.tab) {
      setActiveTab(location.state.tab);
    }

    if (targetQuizId && submissions.length > 0) {
      const matchingSub = submissions.find(
        (s) => (s.quizId?._id || s.quizId)?.toString() === targetQuizId.toString()
      );
      if (matchingSub) {
        setExpandedId(matchingSub._id);
      }
    }
  }, [location.search, location.state, submissions]);

  useEffect(() => {
    fetchPageData();
  }, []);

  const fetchPageData = async () => {
    try {
      if (!clientCache.has('student_quizzes')) {
        setLoading(true);
      }
      const [quizRes, subRes] = await Promise.all([
        api.get('/quiz/all'),
        api.get('/student/submissions'),
      ]);
      const fetchedQuizzes = quizRes.data || [];
      const fetchedSubmissions = subRes.data || [];
      setQuizzes(fetchedQuizzes);
      setSubmissions(fetchedSubmissions);
      clientCache.set('student_quizzes', fetchedQuizzes);
      clientCache.set('student_submissions', fetchedSubmissions);

      const targetQuizId = new URLSearchParams(location.search).get('quizId') || location.state?.quizId;
      if (targetQuizId && fetchedSubmissions.length > 0) {
        const matchingSub = fetchedSubmissions.find(
          (s) => (s.quizId?._id || s.quizId)?.toString() === targetQuizId.toString()
        );
        if (matchingSub) {
          setExpandedId(matchingSub._id);
        }
      }
    } catch (err) {
      console.error('Failed to fetch page data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (expandedId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`submission-${expandedId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [expandedId]);

  const toggleExpand = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const formatTime = (seconds) => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  // Helper icon by subject
  const getSubjectIcon = (subject = '') => {
    const s = subject.toLowerCase();
    if (s.includes('math')) return <Calculator className="w-5 h-5 text-[#7D7067]" />;
    if (s.includes('physic')) return <Atom className="w-5 h-5 text-[#7D7067]" />;
    return <Microscope className="w-5 h-5 text-[#7D7067]" />;
  };

  return (
    <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24 md:pb-12">
        
        {/* Page Header */}
        <div className="space-y-1">
          <button
            onClick={() => navigate('/student/dashboard')}
            className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer mb-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <h1 className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#33291F] flex items-center gap-2.5">
            <HelpCircle className="w-6 h-6 text-[#7A1F1F]" /> Quizzes & Submissions
          </h1>
        </div>

        {/* Top Tab Switcher */}
        <div className="flex items-center gap-3 border-b border-[#F2E6DF] pb-3">
          <button
            onClick={() => setActiveTab('quizzes')}
            className={`px-5 py-2.5 rounded-xl font-extrabold text-xs transition cursor-pointer flex items-center gap-2 ${
              activeTab === 'quizzes'
                ? 'bg-[#7A1F1F] text-white shadow-sm'
                : 'bg-white text-[#7D7067] border border-[#F2E6DF] hover:border-[#7A1F1F] hover:text-[#33291F]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Available Quizzes ({quizzes.length})
          </button>

          <button
            onClick={() => setActiveTab('submissions')}
            className={`px-5 py-2.5 rounded-xl font-extrabold text-xs transition cursor-pointer flex items-center gap-2 ${
              activeTab === 'submissions'
                ? 'bg-[#7A1F1F] text-white shadow-sm'
                : 'bg-white text-[#7D7067] border border-[#F2E6DF] hover:border-[#7A1F1F] hover:text-[#33291F]'
            }`}
          >
            <Award className="w-4 h-4" />
            Submissions & Results ({submissions.length})
          </button>
        </div>

        {loading ? (
          <SkeletonGrid count={3} />
        ) : activeTab === 'quizzes' ? (
          /* TAB 1: AVAILABLE QUIZZES LIST */
          quizzes.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center text-[#7D7067] text-sm border border-[#F2E6DF] shadow-sm max-w-lg mx-auto">
              No published quizzes available at the moment.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {quizzes.map((quiz) => (
                <div
                  key={quiz._id}
                  className="bg-white rounded-3xl p-6 border border-[#F2E6DF] shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition relative overflow-hidden"
                >
                  <div className="space-y-3">
                    {/* Top Row: Subject Tag + Subject Icon */}
                    <div className="flex items-center justify-between">
                      <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#F5E0D8]">
                        {quiz.subject || 'GENERAL'}
                      </span>
                      {getSubjectIcon(quiz.subject)}
                    </div>

                    {/* Quiz Title */}
                    <h3 className="text-lg font-extrabold text-[#33291F] leading-snug">
                      {quiz.title}
                    </h3>

                    {/* Description if present */}
                    {quiz.description && (
                      <p className="text-xs text-[#7D7067] line-clamp-2 leading-relaxed">
                        {quiz.description}
                      </p>
                    )}

                    {/* Meta Row: Questions Count & Time Duration */}
                    <div className="flex items-center gap-4 text-xs font-semibold text-[#7D7067] pt-1">
                      <span className="flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-[#A09387]" />
                        {quiz.questions?.length || 0} Questions
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#A09387]" />
                        {quiz.timerMode === 'perQuestion' || quiz.timerMode === 'perQuestionWithPrevious'
                          ? `${quiz.timePerQuestion || 60}s/Q`
                          : quiz.timeLimit
                          ? `${quiz.timeLimit} Mins`
                          : 'Unlimited'}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Action Button */}
                  {quiz.hasSubmitted ? (
                    <button
                      onClick={() => {
                        setActiveTab('submissions');
                        const matchingSub = submissions.find(
                          (s) => (s.quizId?._id || s.quizId)?.toString() === quiz._id?.toString()
                        );
                        if (matchingSub) {
                          setExpandedId(matchingSub._id);
                        }
                      }}
                      className="w-full py-3 bg-[#EAE5DF] hover:bg-[#ded7d0] text-[#7D7067] font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition text-center cursor-pointer"
                    >
                      View Results <Eye className="w-4 h-4" />
                    </button>
                  ) : (
                    <Link
                      to={`/student/quiz/${quiz._id}/attempt`}
                      className="w-full py-3 bg-[#F5B027] hover:bg-[#E29E1B] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition text-center cursor-pointer"
                    >
                      Start Quiz <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )
        ) : (
          /* TAB 2: SUBMISSIONS & RESULTS LIST */
          submissions.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center space-y-4 border border-[#F2E6DF] shadow-sm max-w-lg mx-auto">
              <BookOpen className="w-12 h-12 text-[#7A1F1F] mx-auto" />
              <h3 className="text-base font-extrabold text-[#33291F]">No submissions yet</h3>
              <p className="text-[#7D7067] text-xs leading-relaxed">
                You haven't attempted any published quizzes yet. Start taking quizzes to view your score history here.
              </p>
              <button
                onClick={() => setActiveTab('quizzes')}
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-2.5 px-6 text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
              >
                Explore Quizzes
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((sub) => {
                const quiz = sub.quizId;
                const isExpanded = expandedId === sub._id;
                const percentage = Math.round((sub.score / (sub.totalMarks || 1)) * 100);

                return (
                  <div
                    key={sub._id}
                    id={`submission-${sub._id}`}
                    className="bg-white rounded-2xl border border-[#F2E6DF] shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition scroll-mt-20"
                  >
                    <div
                      onClick={() => toggleExpand(sub._id)}
                      className="p-5 sm:p-6 cursor-pointer flex flex-col justify-between space-y-4 hover:bg-[#FFFBF8]/50 transition"
                    >
                      {/* Top Subject Tag & Title */}
                      <div>
                        <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#F5E0D8] inline-block mb-2">
                          {quiz?.subject || 'General'}
                        </span>
                        <h3 className="text-base sm:text-lg font-extrabold text-[#33291F] leading-snug">
                          {quiz?.title || 'Quiz Attempt'}
                        </h3>
                      </div>

                      {/* Meta Row: Time Taken & Submitted Timestamp */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs font-semibold text-[#7D7067]">
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#A09387]" />
                          Time: {formatTime(sub.timeTaken)}
                        </span>
                        <span className="hidden sm:inline text-[#D5C9BE]">•</span>
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#A09387]" />
                          Submitted: {new Date(sub.submittedAt).toLocaleString()}
                        </span>
                      </div>

                      {/* Status / Result Row */}
                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F2E6DF]">
                        {sub.disqualified ? (
                          <span className="px-3.5 py-1.5 bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7] font-extrabold text-xs rounded-full flex items-center gap-1.5">
                            <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                            <span>Disqualified (Tab Switch)</span>
                          </span>
                        ) : (
                          <span className="px-3.5 py-1.5 bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] font-extrabold text-xs rounded-full flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Score: {sub.score} / {sub.totalMarks} ({percentage}%)</span>
                          </span>
                        )}

                        <button
                          className="p-1.5 text-[#7D7067] hover:text-[#7A1F1F] transition rounded-full"
                          aria-label="Toggle Question Review"
                        >
                          {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Question Details */}
                    {isExpanded && (
                      <div className="p-5 sm:p-6 bg-[#FFFBF8] border-t border-[#F2E6DF] space-y-4">
                        {sub.disqualified ? (
                          <div className="p-4 bg-[#FDF2F2] border border-[#F8D7D7] rounded-xl text-xs text-[#9B3C3C] space-y-1">
                            <p className="font-extrabold text-sm text-[#9B3C3C]">Disqualified Attempt</p>
                            <p className="leading-relaxed">
                              You were disqualified for switching tabs during this quiz. Score breakdown and answer review are locked. Contact your teacher to clear this attempt and request a retake.
                            </p>
                          </div>
                        ) : (
                          <>
                            <h4 className="font-extrabold text-xs text-[#7D7067] uppercase tracking-wider">
                              Question Review
                            </h4>

                            <div className="space-y-3">
                              {sub.answers?.map((ans, idx) => (
                                <div
                                  key={idx}
                                  className={`p-4 rounded-xl border bg-white space-y-2 ${
                                    ans.isCorrect
                                      ? 'border-[#C8E6C9]'
                                      : !ans.answerGiven
                                      ? 'border-[#FDE68A]'
                                      : 'border-[#F8D7D7]'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <span className="font-bold text-xs text-[#33291F] leading-snug">
                                      Q{idx + 1}. {ans.questionText}
                                    </span>
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 shrink-0 ${
                                        ans.isCorrect
                                          ? 'bg-[#E8F5E9] text-[#2E7D32]'
                                          : !ans.answerGiven
                                          ? 'bg-[#FFF8EE] text-[#D97706]'
                                          : 'bg-[#FDF2F2] text-[#9B3C3C]'
                                      }`}
                                    >
                                      {ans.isCorrect ? (
                                        <CheckCircle2 className="w-3 h-3" />
                                      ) : !ans.answerGiven ? (
                                        <HelpCircle className="w-3 h-3" />
                                      ) : (
                                        <XCircle className="w-3 h-3" />
                                      )}
                                      {ans.scoreObtained > 0 ? `+${ans.scoreObtained}` : ans.scoreObtained} / {ans.maxMarks} Marks
                                    </span>
                                  </div>

                                  <div className="text-xs space-y-1 pt-1">
                                    <p className="text-[#7D7067]">
                                      <strong className="text-[#33291F]">Your Answer:</strong>{' '}
                                      <span
                                        className={
                                          ans.isCorrect
                                            ? 'text-[#2E7D32] font-bold'
                                            : !ans.answerGiven
                                            ? 'text-[#D97706] font-semibold'
                                            : 'text-[#9B3C3C] font-bold'
                                        }
                                      >
                                        {ans.answerGiven || '(Unattempted - 0 marks)'}
                                      </span>
                                      {ans.scoreObtained < 0 && (
                                        <span className="text-[#9B3C3C] text-[11px] font-bold ml-2">
                                          ({ans.scoreObtained} negative marks deducted)
                                        </span>
                                      )}
                                    </p>

                                    {!ans.isCorrect && ans.correctAnswer && (
                                      <p className="text-[#2E7D32] font-medium">
                                        <strong>Correct Answer:</strong> {ans.correctAnswer}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        )}
      </main>
    </div>
  );
};

export default StudentSubmissions;
