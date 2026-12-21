import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutGrid,
  Users,
  FileText,
  Video,
  Trophy,
  User,
  LogOut,
  GraduationCap,
  Plus,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  Search,
  Clock,
  Microscope,
  Calculator,
  Atom,
  Edit,
  Trash2,
  Eye,
  FileEdit,
} from 'lucide-react';
import { SkeletonGrid } from '../../components/Skeleton';
import clientCache from '../../services/clientCache';

const getSubjectIcon = (subject = '') => {
  const s = subject.toLowerCase();
  if (s.includes('math')) return <Calculator className="w-5 h-5 text-[#7D7067]" />;
  if (s.includes('physic')) return <Atom className="w-5 h-5 text-[#7D7067]" />;
  return <Microscope className="w-5 h-5 text-[#7D7067]" />;
};

const TeacherQuizzes = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const showAllQuizzes = searchParams.get('view') === 'all';

  const [quizzes, setQuizzes] = useState(() => clientCache.get('teacher_dash_quizzes') || []);
  const [loading, setLoading] = useState(() => !clientCache.has('teacher_dash_quizzes'));
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/teacher/home')
      .then((res) => {
        if (!active) return;
        const qData = res.data?.quizzes || [];
        setQuizzes(qData);
        clientCache.set('teacher_dash_quizzes', qData);
      })
      .catch((err) => {
        console.error('Error fetching quizzes:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTogglePublish = async (quiz) => {
    try {
      const updated = await api.put(`/quiz/${quiz._id}`, {
        isPublished: !quiz.isPublished,
      });
      const nextList = quizzes.map((q) =>
        q._id === quiz._id ? { ...q, isPublished: updated.data.isPublished } : q
      );
      setQuizzes(nextList);
      clientCache.set('teacher_dash_quizzes', nextList);
    } catch {
      alert('Failed to toggle publish status.');
    }
  };

  const handleDeleteQuiz = async (id) => {
    if (!window.confirm('Are you sure you want to delete this quiz? All student submissions will also be deleted.')) {
      return;
    }
    try {
      await api.delete(`/quiz/${id}`);
      const nextList = quizzes.filter((q) => q._id !== id);
      setQuizzes(nextList);
      clientCache.set('teacher_dash_quizzes', nextList);
    } catch {
      alert('Failed to delete quiz.');
    }
  };

  const filteredQuizzes = quizzes.filter(
    (q) =>
      (q.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (q.subject || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const currentPath = location.pathname;

  return (
    <div className="min-h-screen bg-[#FDF6F3] flex font-sans text-[#33291F]">
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside className="hidden md:flex flex-col w-64 fixed left-0 top-0 bottom-0 bg-[#FAF5F2] border-r border-[#E8DCD5] z-40 p-5 justify-between">
        <div className="space-y-6">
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
              to="/teacher/quizzes"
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
            <GraduationCap className="w-6 h-6 text-[#7A1F1F]" />
            <h1 className="font-rounded font-extrabold text-xl sm:text-2xl text-[#33291F]">
              {showAllQuizzes ? 'All Quizzes' : 'Quizzes'}
            </h1>
          </div>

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
        </header>

        <main className="p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6 pb-24 md:pb-12 min-w-0">
          {!showAllQuizzes ? (
            /* TWO-CARD QUIZZES HUB */
            <div className="space-y-6">
              <div>
                <h2 className="font-rounded text-lg sm:text-xl font-extrabold text-[#33291F]">
                  Manage Quizzes
                </h2>
                <p className="text-xs sm:text-sm text-[#7D7067] font-medium mt-1">
                  Create a new quiz or view all existing quizzes to edit, publish, or check student results.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Card 1: Create New Quiz */}
                <Link
                  to="/teacher/quiz/create"
                  className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F2E6DF] shadow-sm hover:shadow-md hover:border-[#7A1F1F]/40 transition flex flex-col justify-between space-y-6 group cursor-pointer"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#F5E0D8]">
                        QUIZ BUILDER
                      </span>
                      <div className="w-11 h-11 rounded-2xl bg-[#FDF4F0] text-[#7A1F1F] border border-[#F5E0D8] flex items-center justify-center group-hover:scale-105 transition">
                        <FileEdit className="w-5 h-5" />
                      </div>
                    </div>

                    <div>
                      <h3 className="text-xl font-extrabold text-[#33291F] group-hover:text-[#7A1F1F] transition">
                        Create New Quiz
                      </h3>
                      <p className="text-xs sm:text-sm text-[#7D7067] mt-1.5 leading-relaxed">
                        Set up quiz title, timer mode (whole-quiz or per-question), instructions, or bulk import MCQs from Excel.
                      </p>
                    </div>
                  </div>

                  <div className="w-full py-3.5 bg-[#7A1F1F] group-hover:bg-[#611616] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition">
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    Create New Quiz
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
                  </div>
                </Link>

                {/* Card 2: See All Quizzes */}
                <button
                  type="button"
                  onClick={() => setSearchParams({ view: 'all' })}
                  className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F2E6DF] shadow-sm hover:shadow-md hover:border-[#F5B027]/70 transition flex flex-col justify-between space-y-6 group cursor-pointer text-left"
                >
                  <div className="space-y-4 w-full">
                    <div className="flex items-center justify-between">
                      <span className="bg-[#FFF8EE] text-[#D97706] px-3.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#FDE68A]">
                        {quizzes.length} {quizzes.length === 1 ? 'QUIZ' : 'QUIZZES'}
                      </span>
                      <div className="w-11 h-11 rounded-2xl bg-[#FFF8EE] text-[#D97706] border border-[#FDE68A] flex items-center justify-center group-hover:scale-105 transition">
                        <BookOpen className="w-5 h-5" />
                      </div>
                    </div>

                    <div>
                      <h3 className="text-xl font-extrabold text-[#33291F] group-hover:text-[#D97706] transition">
                        See All Quizzes
                      </h3>
                      <p className="text-xs sm:text-sm text-[#7D7067] mt-1.5 leading-relaxed">
                        Browse every created quiz in a clean card layout, inspect questions &amp; timers, edit, publish, or view results.
                      </p>
                    </div>
                  </div>

                  <div className="w-full py-3.5 bg-[#F5B027] group-hover:bg-[#E29E1B] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition">
                    See All Quizzes
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
                  </div>
                </button>
              </div>
            </div>
          ) : (
            /* SEE ALL QUIZZES CARD GRID (Matches Student Quiz Card Layout) */
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setSearchParams({})}
                    className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to Quizzes
                  </button>
                  <h2 className="text-xl font-extrabold text-[#33291F] tracking-tight">
                    All Quizzes ({filteredQuizzes.length})
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  <div className="relative flex-1 min-w-[200px] sm:w-64">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search by title or subject..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E8DCD5] bg-white text-xs text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] transition shadow-2xs"
                    />
                  </div>

                  <Link
                    to="/teacher/quiz/create"
                    className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-xs flex items-center gap-1.5 transition shrink-0"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" /> Create Quiz
                  </Link>
                </div>
              </div>

              {loading ? (
                <SkeletonGrid count={3} />
              ) : filteredQuizzes.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center text-[#7D7067] text-sm border border-[#F2E6DF] shadow-sm space-y-3">
                  <p>
                    {quizzes.length === 0
                      ? 'No quizzes created yet. Click "Create Quiz" to add your first quiz!'
                      : 'No quizzes match your search.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredQuizzes.map((quiz) => (
                    <div
                      key={quiz._id}
                      className="bg-white rounded-3xl p-6 border border-[#F2E6DF] shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition relative overflow-hidden"
                    >
                      <div className="space-y-3">
                        {/* Top Row: Subject Tag + Status Pill + Subject Icon */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#F5E0D8]">
                              {quiz.subject || 'GENERAL'}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleTogglePublish(quiz)}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border cursor-pointer transition ${
                                quiz.isPublished
                                  ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9] hover:bg-[#DCF0DD]'
                                  : 'bg-[#FFF8EE] text-[#D97706] border-[#FDE68A] hover:bg-[#FEF0D4]'
                              }`}
                              title="Click to toggle publish status"
                            >
                              {quiz.isPublished ? 'Active' : 'Draft'}
                            </button>
                          </div>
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
                            <FileText className="w-4 h-4 text-[#9E9085]" />
                            {quiz.questions?.length || 0} Questions
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-[#9E9085]" />
                            {quiz.timerMode === 'perQuestion' || quiz.timerMode === 'perQuestionWithPrevious'
                              ? `${quiz.timePerQuestion || 60}s/Q`
                              : quiz.timeLimit
                              ? `${quiz.timeLimit} Mins`
                              : 'Unlimited'}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Actions */}
                      <div className="space-y-2.5 pt-1">
                        <Link
                          to={`/teacher/quiz/${quiz._id}/results`}
                          className="w-full py-3 bg-[#F5B027] hover:bg-[#E29E1B] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition text-center cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                          View Results ({quiz.submissionCount || 0})
                          <ArrowRight className="w-4 h-4" />
                        </Link>

                        <div className="flex items-center gap-2">
                          <Link
                            to={`/teacher/quiz/${quiz._id}/edit`}
                            className="flex-1 py-2 bg-[#FDF4F0] hover:bg-[#7A1F1F] text-[#7A1F1F] hover:text-white border border-[#F2E0D8] font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition"
                          >
                            <Edit className="w-3.5 h-3.5" /> Edit Quiz
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteQuiz(quiz._id)}
                            className="p-2 rounded-xl bg-[#FFF5F5] hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 transition cursor-pointer"
                            title={`Delete ${quiz.title}`}
                            aria-label={`Delete ${quiz.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default TeacherQuizzes;
