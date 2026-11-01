import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  ArrowLeft,
  Users,
  Download,
  Search,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  Award,
  BarChart3,
  RotateCcw,
  LayoutGrid,
  FileText,
  Video,
  Trophy,
  User,
  LogOut,
  GraduationCap,
  AlertOctagon,
  HelpCircle,
} from 'lucide-react';
import { SkeletonTable, SkeletonCard } from '../../components/Skeleton';

const QuizResults = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const [quizData, setQuizData] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [filteredSubmissions, setFilteredSubmissions] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState(null);

  useEffect(() => {
    fetchResults();
  }, [id]);

  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredSubmissions(submissions);
    } else {
      const term = searchTerm.toLowerCase();
      setFilteredSubmissions(
        submissions.filter(
          (s) =>
            s.studentId?.name?.toLowerCase().includes(term) ||
            s.studentId?.rollNo?.toLowerCase().includes(term)
        )
      );
    }
  }, [searchTerm, submissions]);

  const fetchResults = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/quiz/${id}/results`);
      setQuizData(res.data.quiz);
      setSubmissions(res.data.submissions || []);
      setFilteredSubmissions(res.data.submissions || []);
    } catch (err) {
      console.error('Failed to load quiz results:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds) => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const handleExportCSV = () => {
    if (submissions.length === 0) {
      alert('No submission data available to export.');
      return;
    }

    const headers = ['Student Name', 'Roll Number', 'Mobile Number', 'Score', 'Total Marks', 'Time Taken', 'Submitted At'];
    const rows = submissions.map((s) => [
      `"${s.studentId?.name || 'N/A'}"`,
      `"${s.studentId?.rollNo || 'N/A'}"`,
      `"${s.studentId?.mobileNo || 'N/A'}"`,
      s.score,
      s.totalMarks,
      `"${formatTime(s.timeTaken)}"`,
      `"${new Date(s.submittedAt).toLocaleString()}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${quizData?.title || 'Quiz'}_Results.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAllowRetake = async (subId) => {
    if (!window.confirm('Allow this student to retake the quiz? Their previous submission will be reset.')) return;
    try {
      await api.post(`/submissions/${subId}/allow-retake`);
      setSubmissions(submissions.filter((s) => s._id !== subId));
      if (selectedSubmission?._id === subId) setSelectedSubmission(null);
      alert('Student submission reset. Retake allowed.');
    } catch (err) {
      alert('Failed to allow retake.');
    }
  };

  const currentPath = location.pathname;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDF6F3] p-8 max-w-5xl mx-auto space-y-6">
        <SkeletonCard />
        <SkeletonTable rows={5} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDF6F3] flex font-sans text-[#33291F]">
      
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside className="hidden md:flex flex-col w-64 fixed left-0 top-0 bottom-0 bg-[#FAF5F2] border-r border-[#E8DCD5] z-40 p-5 justify-between">
        <div className="space-y-6">
          
          {/* Logo & Title */}
          <div className="space-y-4">
            <Link to="/teacher/dashboard" className="flex items-center gap-2.5">
              <img
                src="/karniacademy.png"
                alt="Karni Academy"
                className="w-10 h-10 object-cover rounded-xl border border-[#F2E6DF] shadow-xs"
              />
              <div>
                <span className="font-rounded font-extrabold text-lg leading-tight text-[#7A1F1F] tracking-tight block">
                  Karni Academy
                </span>
                <span className="text-[10px] font-bold text-[#7D7067] uppercase tracking-wider block">
                  Faculty Admin
                </span>
              </div>
            </Link>

            {/* Teacher Profile Card Row */}
            <div className="p-3 bg-white rounded-2xl border border-[#F2E6DF] shadow-xs flex items-center gap-3">
              {user?.profilePicUrl ? (
                <img
                  src={user.profilePicUrl}
                  alt="Profile Avatar"
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#7A1F1F]/20 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                  {(user?.username || user?.name || 'T')[0].toUpperCase()}
                </div>
              )}
              <div className="overflow-hidden">
                <h4 className="font-extrabold text-xs text-[#33291F] truncate">
                  {user?.username || user?.name || 'Teacher Faculty'}
                </h4>
                <p className="text-[10px] font-semibold text-[#7D7067]">Role: Teacher</p>
              </div>
            </div>
          </div>

          {/* Vertical Navigation Links */}
          <nav className="space-y-1.5 pt-2">
            <Link
              to="/teacher/dashboard"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/dashboard'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              Teacher Portal
            </Link>

            <Link
              to="/teacher/students"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/students'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <Users className="w-4 h-4" />
              Students
            </Link>

            <Link
              to="/teacher/quiz/create"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath.includes('/quiz')
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <FileText className="w-4 h-4" />
              Quizzes
            </Link>

            <Link
              to="/teacher/videos"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/videos'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <Video className="w-4 h-4" />
              Videos
            </Link>

            <Link
              to="/teacher/scoreboard"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/scoreboard'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <Trophy className="w-4 h-4" />
              Leaderboard
            </Link>

            <Link
              to="/teacher/profile"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/profile'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <User className="w-4 h-4" />
              Profile Settings
            </Link>
          </nav>
        </div>

        {/* Sidebar Footer Logout */}
        <button
          onClick={() => {
            logout();
            navigate('/teacher/login');
          }}
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Log out
        </button>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 md:ml-64 flex flex-col min-w-0">
        
        {/* TOP BAR */}
        <header className="bg-[#FDF6F3] border-b border-[#F2E6DF] px-4 sm:px-8 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-[#7A1F1F]" />
            <h1 className="font-rounded font-extrabold text-xl sm:text-2xl text-[#33291F]">
              Quiz Results & Submissions
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/teacher/profile')}
              className="flex items-center gap-2 cursor-pointer group"
              title="Profile Settings"
            >
              <span className="hidden sm:block text-right text-xs font-extrabold text-[#33291F]">
                {user?.username || 'Teacher Faculty'}
              </span>
              {user?.profilePicUrl ? (
                <img
                  src={user.profilePicUrl}
                  alt="Profile"
                  className="w-9 h-9 rounded-full object-cover border-2 border-[#7A1F1F]/20 shadow-xs group-hover:scale-105 transition"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-extrabold text-xs shadow-xs group-hover:scale-105 transition">
                  {(user?.username || 'T')[0].toUpperCase()}
                </div>
              )}
            </button>
          </div>
        </header>

        {/* MAIN BODY CONTAINER */}
        <main className="p-4 sm:p-8 space-y-6 pb-24 md:pb-12">
          
          {/* Action Header Row */}
          <div className="flex items-center justify-between gap-4">
            <button
              onClick={() => navigate('/teacher/dashboard')}
              className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </button>

            <button
              onClick={handleExportCSV}
              className="text-xs font-bold text-[#7D7067] hover:text-[#7A1F1F] flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#7A1F1F]" /> Export CSV / Excel
            </button>
          </div>

          {/* Quiz Summary Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F2E6DF] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#F5E0D8] inline-block mb-1">
                {quizData?.subject || 'General'}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#33291F] leading-snug">
                {quizData?.title}
              </h2>
              {quizData?.description && (
                <p className="text-xs text-[#7D7067] font-medium">{quizData.description}</p>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0 flex-wrap">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#7D7067] bg-[#FFFBF8] px-3.5 py-2 rounded-xl border border-[#F2E6DF]">
                <Users className="w-4 h-4 text-[#7A1F1F]" /> Total Attempts: {submissions.length}
              </span>
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#7D7067] bg-[#FFFBF8] px-3.5 py-2 rounded-xl border border-[#F2E6DF]">
                <Award className="w-4 h-4 text-[#7A1F1F]" /> Total Marks: {quizData?.totalMarks}
              </span>
            </div>
          </div>

          {/* Search Bar & Counter Row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="relative max-w-md w-full">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search student by name or roll number..."
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#A09387] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition shadow-xs"
              />
            </div>
            <span className="text-xs font-bold text-[#7D7067]">
              Showing {filteredSubmissions.length} of {submissions.length} submissions
            </span>
          </div>

          {/* Submissions Table Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F2E6DF] shadow-xs space-y-4 overflow-hidden">
            {filteredSubmissions.length === 0 ? (
              <div className="py-12 text-center text-[#7D7067] text-sm">
                No student submissions match your search.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#F2E6DF] text-[11px] font-extrabold text-[#7D7067] uppercase tracking-wider">
                      <th className="pb-3 px-4">#</th>
                      <th className="pb-3 px-4">Student Name</th>
                      <th className="pb-3 px-4">Roll Number</th>
                      <th className="pb-3 px-4">Score / Status</th>
                      <th className="pb-3 px-4">Time Taken</th>
                      <th className="pb-3 px-4">Submitted At</th>
                      <th className="pb-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E6DF] text-xs text-[#33291F]">
                    {filteredSubmissions.map((sub, idx) => {
                      const percentage = Math.round((sub.score / (sub.totalMarks || 1)) * 100);
                      return (
                        <tr key={sub._id} className="hover:bg-[#FFFBF8]/60 transition">
                          <td className="py-4 px-4 font-extrabold text-[#7D7067]">{idx + 1}</td>
                          <td className="py-4 px-4 font-extrabold text-[#33291F]">
                            {sub.studentId?.name || 'N/A'}
                          </td>
                          <td className="py-4 px-4 text-[#7D7067] font-semibold">
                            {sub.studentId?.rollNo || 'N/A'}
                          </td>
                          <td className="py-4 px-4">
                            {sub.disqualified ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7]">
                                <AlertOctagon className="w-3.5 h-3.5 shrink-0" /> Disqualified (Tab Switch)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]">
                                {sub.score} / {sub.totalMarks} ({percentage}%)
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4 text-[#7D7067] font-semibold">
                            {formatTime(sub.timeTaken)}
                          </td>
                          <td className="py-4 px-4 text-[#7D7067]">
                            {new Date(sub.submittedAt).toLocaleString()}
                          </td>
                          <td className="py-4 px-4 text-right space-x-2">
                            <button
                              onClick={() => setSelectedSubmission(sub)}
                              className="text-xs font-bold text-[#7D7067] hover:text-[#7A1F1F] inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Inspect
                            </button>

                            <button
                              onClick={() => handleAllowRetake(sub._id)}
                              className="px-3 py-1.5 rounded-lg bg-[#FFF8EE] hover:bg-[#FDE68A] text-[#D97706] border border-[#FDE68A] font-bold text-xs transition cursor-pointer inline-flex items-center gap-1 shadow-xs"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Allow Retake
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Answer Breakdown / Inspect Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl border border-[#F2E6DF]">
            <div className="p-6 border-b border-[#F2E6DF] flex items-center justify-between">
              <div>
                <h3 className="font-rounded font-extrabold text-base text-[#33291F]">
                  Submission Inspection: {selectedSubmission.studentId?.name}
                </h3>
                <p className="text-xs text-[#7D7067] font-medium mt-0.5">
                  Roll No: {selectedSubmission.studentId?.rollNo} | Score: {selectedSubmission.score} / {selectedSubmission.totalMarks}
                </p>
              </div>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="p-1.5 text-[#7D7067] hover:text-[#33291F] rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {selectedSubmission.answers?.map((ans, index) => (
                <div
                  key={index}
                  className={`p-4 rounded-2xl border ${
                    ans.isCorrect
                      ? 'bg-[#E8F5E9]/40 border-[#C8E6C9]'
                      : !ans.answerGiven
                      ? 'bg-[#FFF8EE]/40 border-[#FDE68A]'
                      : 'bg-[#FDF2F2] border-[#F8D7D7]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-extrabold text-xs text-[#33291F] leading-snug">
                      Q{index + 1}. {ans.questionText}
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

                  <div className="mt-2 text-xs space-y-1">
                    <p className="text-[#7D7067]">
                      <strong className="text-[#33291F]">Student Answer:</strong>{' '}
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

            <div className="p-5 border-t border-[#F2E6DF] flex justify-end">
              <button
                onClick={() => setSelectedSubmission(null)}
                className="px-5 py-2 rounded-xl bg-[#7A1F1F] text-white font-extrabold text-xs shadow-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuizResults;
