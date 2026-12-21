import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../../services/api';
import AchieverModal from '../../components/AchieverModal';
import { useAuth } from '../../context/AuthContext';
import {
  FileText,
  Users,
  Video,
  Plus,
  Edit,
  Trash2,
  BookOpen,
  Search,
  BarChart3,
  Eye,
  Trophy,
  GraduationCap,
  LayoutGrid,
  User,
  LogOut,
  Bell,
} from 'lucide-react';
import { SkeletonTable } from '../../components/Skeleton';
import clientCache from '../../services/clientCache';

const TeacherDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [quizzes, setQuizzes] = useState(() => clientCache.get('teacher_dash_quizzes') || []);
  const [achievers, setAchievers] = useState(() => clientCache.get('teacher_dash_achievers') || []);
  const [stats, setStats] = useState(() => clientCache.get('teacher_dash_stats') || {
    totalStudents: 0,
    activeQuizzes: 0,
    totalVideos: 0,
    recentSubmissions: [],
  });
  const [loading, setLoading] = useState(() => !clientCache.has('teacher_dash_quizzes'));
  const [searchTerm, setSearchTerm] = useState('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAchiever, setEditingAchiever] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async (silent = false) => {
    try {
      if (!silent && !clientCache.has('teacher_dash_quizzes') && quizzes.length === 0) {
        setLoading(true);
      }
      const res = await api.get('/teacher/home');
      const qData = res.data?.quizzes || [];
      const aData = res.data?.achievers || [];
      const rawStats = res.data?.stats || {};
      const sData = {
        totalStudents: rawStats.totalStudents || 0,
        activeQuizzes: rawStats.activeQuizzes || 0,
        totalVideos: rawStats.totalVideos || 0,
        recentSubmissions: rawStats.recentSubmissions || [],
      };
      setQuizzes(qData);
      setAchievers(aData);
      setStats(sData);

      clientCache.set('teacher_dash_quizzes', qData);
      clientCache.set('teacher_dash_achievers', aData);
      clientCache.set('teacher_dash_stats', sData);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePublish = async (quiz) => {
    try {
      const updated = await api.put(`/quiz/${quiz._id}`, {
        isPublished: !quiz.isPublished,
      });
      const nextQuizzes = quizzes.map((q) =>
        q._id === quiz._id ? { ...q, isPublished: updated.data.isPublished } : q
      );
      setQuizzes(nextQuizzes);
      clientCache.set('teacher_dash_quizzes', nextQuizzes);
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
      const nextQuizzes = quizzes.filter((q) => q._id !== id);
      setQuizzes(nextQuizzes);
      clientCache.set('teacher_dash_quizzes', nextQuizzes);
    } catch {
      alert('Failed to delete quiz.');
    }
  };

  const handleDeleteAchiever = async (id) => {
    if (!window.confirm('Are you sure you want to delete this achiever record?')) return;
    try {
      await api.delete(`/achievers/${id}`);
      const nextAchievers = achievers.filter((a) => a._id !== id);
      setAchievers(nextAchievers);
      clientCache.set('teacher_dash_achievers', nextAchievers);
      fetchData(true);
    } catch {
      alert('Failed to delete achiever.');
    }
  };

  const filteredQuizzes = quizzes.filter((q) =>
    (q.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (q.subject || '').toLowerCase().includes(searchTerm.toLowerCase())
  );
  const visibleQuizzes = filteredQuizzes.slice(0, 5);

  const currentPath = location.pathname;

  return (
    <div className="min-h-screen bg-[#FDF6F3] flex font-sans text-[#33291F]">

      {/* LEFT SIDEBAR NAVIGATION (Desktop & Laptop) */}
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
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${currentPath === '/teacher/dashboard'
                ? 'bg-[#7A1F1F] text-white shadow-xs'
                : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
            >
              <LayoutGrid className="w-4 h-4" />
              Teacher Portal
            </Link>

            <Link
              to="/teacher/students"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${currentPath === '/teacher/students'
                ? 'bg-[#7A1F1F] text-white shadow-xs'
                : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
            >
              <Users className="w-4 h-4" />
              Students
            </Link>

            <Link
              to="/teacher/quizzes"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${currentPath.includes('/quiz')
                ? 'bg-[#7A1F1F] text-white shadow-xs'
                : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
            >
              <FileText className="w-4 h-4" />
              Quizzes
            </Link>

            <Link
              to="/teacher/videos"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${currentPath === '/teacher/videos'
                ? 'bg-[#7A1F1F] text-white shadow-xs'
                : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
            >
              <Video className="w-4 h-4" />
              Videos
            </Link>

            <Link
              to="/teacher/scoreboard"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${currentPath === '/teacher/scoreboard'
                ? 'bg-[#7A1F1F] text-white shadow-xs'
                : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
            >
              <Trophy className="w-4 h-4" />
              Leaderboard
            </Link>

            <Link
              to="/teacher/profile"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${currentPath === '/teacher/profile'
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

        {/* TOP BAR IN MAIN CONTENT AREA */}
        <header className="bg-[#FDF6F3] border-b border-[#F2E6DF] px-4 sm:px-8 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-[#7A1F1F]" />
            <h1 className="font-rounded font-extrabold text-xl sm:text-2xl text-[#33291F]">
              Dashboard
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
        <main className="p-4 sm:p-8 space-y-7 pb-24 md:pb-12">

          {/* Welcome Banner Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F2E6DF] shadow-xs relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">

            {/* Watermark Karni Academy Logo */}
            <div className="absolute right-2 -bottom-4 top-0 flex items-center pointer-events-none opacity-10">
              <img
                src="/karniacademy.png"
                alt=""
                className="w-48 h-48 sm:w-56 sm:h-56 object-contain rounded-full"
              />
            </div>

            <div className="space-y-2 relative z-10 max-w-xl">
              <h2 className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#33291F] tracking-tight">
                Welcome Back, Professor!
              </h2>
              <p className="text-xs sm:text-sm text-[#7D7067] font-medium leading-relaxed">
                Manage your curriculum, track student progress, and create engaging content.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 relative z-10 shrink-0">
              <button
                onClick={() => {
                  setEditingAchiever(null);
                  setIsModalOpen(true);
                }}
                className="bg-white hover:bg-[#FDF4F0] text-[#7A1F1F] border border-[#7A1F1F]/40 px-5 py-3 rounded-xl font-extrabold text-xs shadow-xs transition flex items-center gap-2 cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-[#7A1F1F]" />
                Add Winner
              </button>

              <Link
                to="/teacher/quiz/create"
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-5 py-3 rounded-xl font-extrabold text-xs shadow-sm transition flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                Create New Quiz
              </Link>
            </div>
          </div>

          {/* Stat Cards Grid Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

            {/* Stat Card 1: Total Students (Click to view login/registered students) */}
            <Link
              to="/teacher/students"
              className="bg-white rounded-2xl p-5 border border-[#F2E6DF] shadow-xs space-y-2 hover:border-[#7A1F1F]/40 hover:shadow-md hover:-translate-y-0.5 transition duration-200 cursor-pointer block group"
              title="Click to view all registered students"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#E8F5E9] text-[#2E7D32] flex items-center justify-center shadow-xs group-hover:scale-105 transition">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-2xl font-extrabold text-[#33291F] mt-2 group-hover:text-[#7A1F1F] transition">
                  {stats.totalStudents}
                </h3>
                <p className="text-xs font-bold text-[#7D7067] uppercase tracking-wider mt-0.5 flex items-center justify-between">
                  <span>TOTAL STUDENTS</span>
                  <span className="text-[10px] text-[#7A1F1F] font-bold opacity-0 group-hover:opacity-100 transition">View →</span>
                </p>
              </div>
            </Link>

            {/* Stat Card 2: Active Quizzes */}
            <Link
              to="/teacher/quizzes"
              className="bg-white rounded-2xl p-5 border border-[#F2E6DF] shadow-xs space-y-2 hover:border-[#7A1F1F]/40 hover:shadow-md hover:-translate-y-0.5 transition duration-200 cursor-pointer block group"
              title="Click to manage and create quizzes"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#FDF4F0] text-[#7A1F1F] flex items-center justify-center shadow-xs border border-[#F5E0D8] group-hover:scale-105 transition">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-2xl font-extrabold text-[#33291F] mt-2 group-hover:text-[#7A1F1F] transition">
                  {stats.activeQuizzes}
                </h3>
                <p className="text-xs font-bold text-[#7D7067] uppercase tracking-wider mt-0.5 flex items-center justify-between">
                  <span>CREATE QUIZ</span>
                  <span className="text-[10px] text-[#7A1F1F] font-bold opacity-0 group-hover:opacity-100 transition">Manage →</span>
                </p>
              </div>
            </Link>

            {/* Stat Card 3: Active Videos */}
            <Link
              to="/teacher/videos"
              className="bg-white rounded-2xl p-5 border border-[#F2E6DF] shadow-xs space-y-2 hover:border-[#7A1F1F]/40 hover:shadow-md hover:-translate-y-0.5 transition duration-200 cursor-pointer block group"
              title="Click to manage video lectures"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#FFF8EE] text-[#D97706] flex items-center justify-center shadow-xs border border-[#FDE68A] group-hover:scale-105 transition">
                <Video className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-2xl font-extrabold text-[#33291F] mt-2 group-hover:text-[#7A1F1F] transition">
                  {stats.totalVideos}
                </h3>
                <p className="text-xs font-bold text-[#7D7067] uppercase tracking-wider mt-0.5 flex items-center justify-between">
                  <span>ACTIVE VIDEOS</span>
                  <span className="text-[10px] text-[#7A1F1F] font-bold opacity-0 group-hover:opacity-100 transition">Manage →</span>
                </p>
              </div>
            </Link>

            {/* Stat Card 4: Top Achievers */}
            <Link
              to="/teacher/scoreboard"
              className="bg-white rounded-2xl p-5 border border-[#F2E6DF] shadow-xs space-y-2 hover:border-[#7A1F1F]/40 hover:shadow-md hover:-translate-y-0.5 transition duration-200 cursor-pointer block group"
              title="Click to view winners and leaderboard"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#EAE5DF] text-[#33291F] flex items-center justify-center shadow-xs group-hover:scale-105 transition">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-2xl font-extrabold text-[#33291F] mt-2 group-hover:text-[#7A1F1F] transition">
                  {achievers.length}
                </h3>
                <p className="text-xs font-bold text-[#7D7067] uppercase tracking-wider mt-0.5 flex items-center justify-between">
                  <span>TOP ACHIEVERS</span>
                  <span className="text-[10px] text-[#7A1F1F] font-bold opacity-0 group-hover:opacity-100 transition">View →</span>
                </p>
              </div>
            </Link>

          </div>

          {/* Achievers / Winners Management Section */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F2E6DF] shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#33291F] flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[#F5B027]" />
                  Top Achievers & Winners Management
                </h3>
                <p className="text-xs text-[#7D7067] font-medium mt-0.5">
                  Manually add winners to highlight on student dashboards & leaderboards.
                </p>
              </div>

              <button
                onClick={() => {
                  setEditingAchiever(null);
                  setIsModalOpen(true);
                }}
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Winner
              </button>
            </div>

            {achievers.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#7D7067] bg-[#FFFBF8] rounded-2xl border border-dashed border-[#F2E6DF]">
                No winners manually added yet. Click "Add Winner" to celebrate outstanding students!
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {achievers.slice(0, 3).map((ach) => (
                    <div
                      key={ach._id}
                      className="p-4 rounded-2xl bg-[#FFFBF8] border border-[#F2E6DF] flex items-start justify-between gap-3 relative group"
                    >
                      <div className="flex items-center gap-3">
                        {ach.profilePicUrl ? (
                          <img
                            src={ach.profilePicUrl}
                            alt=""
                            className="w-10 h-10 rounded-full object-cover border border-[#F2E6DF]"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[#FDF4F0] text-[#7A1F1F] font-bold flex items-center justify-center text-sm border border-[#F5E0D8]">
                            {(ach.name || 'A')[0].toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-xs text-[#33291F]">{ach.name}</span>
                            {ach.title?.trim() && (
                              <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-[#FFF8EE] text-[#D97706] border border-[#FDE68A]">
                                {ach.title}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#7D7067] font-medium mt-0.5">
                            {ach.quizOrEvent}
                            {ach.scoreOrBadge?.trim() ? ` • ${ach.scoreOrBadge}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => {
                            setEditingAchiever(ach);
                            setIsModalOpen(true);
                          }}
                          className="p-1 text-[#7D7067] hover:text-[#7A1F1F] transition cursor-pointer"
                          title="Edit Winner"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteAchiever(ach._id)}
                          className="p-1 text-[#7D7067] hover:text-red-600 transition cursor-pointer"
                          title="Delete Winner"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {achievers.length > 3 && (
                  <div className="flex justify-end">
                    <Link
                      to="/teacher/scoreboard"
                      className="text-xs font-bold text-[#7A1F1F] hover:underline inline-flex items-center gap-1"
                    >
                      View all {achievers.length} achievers on Leaderboard →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quiz Management Card Table */}
          <div className="bg-white rounded-3xl p-4 sm:p-8 border border-[#F2E6DF] shadow-xs space-y-5">

            {/* Table Header & Search */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h3 className="text-base sm:text-lg font-extrabold text-[#33291F] flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#7A1F1F]" />
                Recent Quizzes & Management
              </h3>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search quizzes..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-xs text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition shadow-xs"
                />
              </div>
            </div>

            {loading ? (
              <div className="p-4">
                <SkeletonTable rows={4} />
              </div>
            ) : filteredQuizzes.length === 0 ? (
              <div className="text-center py-12 text-[#7D7067] text-sm">
                {quizzes.length === 0
                  ? 'No quizzes created yet. Click "Create New Quiz" to add one!'
                  : 'No quizzes match your search.'}
              </div>
            ) : (
              <>
                {/* Mobile Card List (No horizontal cutoff) */}
                <div className="md:hidden space-y-3">
                  {visibleQuizzes.map((quiz) => (
                    <div
                      key={quiz._id}
                      className="p-4 rounded-2xl bg-[#FFFBF8] border border-[#F2E6DF] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <h4 className="font-extrabold text-sm text-[#33291F] leading-snug">
                          {quiz.title}
                        </h4>
                        {quiz.isPublished ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] shrink-0">
                            Active
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF8EE] text-[#D97706] border border-[#FDE68A] shrink-0">
                            Draft
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="bg-[#FDF4F0] text-[#7A1F1F] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border border-[#F5E0D8]">
                          {quiz.subject || 'General'}
                        </span>
                        <span className="text-[11px] font-semibold text-[#7D7067]">
                          • {quiz.questions?.length || 0} Questions
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[#F2E6DF]">
                        <button
                          onClick={() => handleTogglePublish(quiz)}
                          className="text-[11px] font-bold text-[#6B5E54] hover:text-[#33291F] px-2.5 py-1.5 bg-white border border-[#E8DCD5] hover:bg-[#EAE5DF] rounded-lg transition cursor-pointer"
                        >
                          {quiz.isPublished ? 'Unpublish' : 'Publish'}
                        </button>
                        <Link
                          to={`/teacher/quiz/${quiz._id}/results`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold bg-[#E8F5E9] text-[#2E7D32] hover:bg-[#2E7D32] hover:text-white border border-[#C8E6C9] rounded-lg transition"
                          title="View Student Submissions & Scores"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Submissions
                        </Link>
                        <div className="flex items-center gap-1.5 ml-auto">
                          <Link
                            to={`/teacher/quiz/${quiz._id}/edit`}
                            className="p-1.5 rounded-lg bg-[#FDF4F0] text-[#7A1F1F] border border-[#F2E0D8] hover:bg-[#7A1F1F] hover:text-white transition cursor-pointer"
                            title="Edit Quiz"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            onClick={() => handleDeleteQuiz(quiz._id)}
                            className="p-1.5 rounded-lg bg-[#FEF2F2] text-red-600 border border-red-200 hover:bg-red-600 hover:text-white transition cursor-pointer"
                            title="Delete Quiz"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#F2E6DF] text-[11px] font-extrabold text-[#7D7067] uppercase tracking-wider">
                        <th className="pb-3 pr-4 whitespace-nowrap">Title</th>
                        <th className="pb-3 pr-4 whitespace-nowrap">Subject</th>
                        <th className="pb-3 pr-4 text-center whitespace-nowrap">Questions</th>
                        <th className="pb-3 pr-4 whitespace-nowrap">Status</th>
                        <th className="pb-3 text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2E6DF] text-xs text-[#33291F]">
                      {visibleQuizzes.map((quiz) => (
                        <tr key={quiz._id} className="hover:bg-[#FFFBF8]/60 transition">
                          <td className="py-4 pr-4">
                            <p className="font-extrabold text-sm text-[#33291F]">{quiz.title}</p>
                          </td>
                          <td className="py-4 pr-4 whitespace-nowrap">
                            <span className="bg-[#FDF4F0] text-[#7A1F1F] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border border-[#F5E0D8]">
                              {quiz.subject || 'General'}
                            </span>
                          </td>
                          <td className="py-4 pr-4 text-center text-[#7D7067] font-semibold whitespace-nowrap">
                            {quiz.questions?.length || 0}
                          </td>
                          <td className="py-4 pr-4 whitespace-nowrap">
                            {quiz.isPublished ? (
                              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]">
                                Active
                              </span>
                            ) : (
                              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFF8EE] text-[#D97706] border border-[#FDE68A]">
                                Draft
                              </span>
                            )}
                          </td>
                          <td className="py-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleTogglePublish(quiz)}
                                className="text-xs font-bold text-[#7D7067] hover:text-[#33291F] px-2.5 py-1.5 bg-[#F5F1EC] hover:bg-[#EAE5DF] rounded-lg transition cursor-pointer"
                              >
                                {quiz.isPublished ? 'Unpublish' : 'Publish'}
                              </button>
                              <Link
                                to={`/teacher/quiz/${quiz._id}/results`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-[#E8F5E9] text-[#2E7D32] hover:bg-[#2E7D32] hover:text-white rounded-lg transition"
                                title="View Student Submissions & Scores"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View Submissions
                              </Link>
                              <Link
                                to={`/teacher/quiz/${quiz._id}/edit`}
                                className="p-1.5 rounded-lg bg-[#FDF4F0] text-[#7A1F1F] border border-[#F2E0D8] hover:bg-[#7A1F1F] hover:text-white transition cursor-pointer"
                                title="Edit Quiz"
                              >
                                <Edit className="w-4 h-4" />
                              </Link>
                              <button
                                onClick={() => handleDeleteQuiz(quiz._id)}
                                className="p-1.5 rounded-lg bg-[#FEF2F2] text-red-600 border border-red-200 hover:bg-red-600 hover:text-white transition cursor-pointer"
                                title="Delete Quiz"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end pt-2 border-t border-[#F2E6DF]">
                  <Link
                    to="/teacher/quizzes?view=all"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FDF4F0] hover:bg-[#7A1F1F] text-[#7A1F1F] hover:text-white border border-[#F2E0D8] text-xs font-extrabold transition"
                  >
                    Show All Quizzes ({quizzes.length}) →
                  </Link>
                </div>
              </>
            )}
          </div>

        </main>
      </div>

      {/* Achiever Modal */}
      <AchieverModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={() => fetchData(true)}
        editingAchiever={editingAchiever}
      />
    </div>
  );
};

export default TeacherDashboard;
