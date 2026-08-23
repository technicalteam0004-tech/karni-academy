import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import api from '../services/api';
import Navbar from '../components/Navbar';
import AchieverModal from '../components/AchieverModal';
import { useAuth } from '../context/AuthContext';
import {
  Trophy,
  Plus,
  Trash2,
  Edit,
  Star,
  ArrowLeft,
  LayoutGrid,
  FileText,
  Video,
  User,
  LogOut,
  GraduationCap,
} from 'lucide-react';

const Scoreboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [achievers, setAchievers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAchiever, setEditingAchiever] = useState(null);

  useEffect(() => {
    fetchAchievers();
  }, []);

  const fetchAchievers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/achievers');
      setAchievers(res.data || []);
    } catch (err) {
      console.error('Failed to fetch achievers:', err);
      setAchievers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAchiever = async (id) => {
    if (!window.confirm('Are you sure you want to remove this winner/achiever entry?')) return;
    try {
      await api.delete(`/achievers/${id}`);
      fetchAchievers();
    } catch (err) {
      alert('Failed to delete achiever');
    }
  };

  const isTeacher = user?.role === 'teacher';
  const currentPath = location.pathname;

  // Only show students who actually qualify with a rank or score
  const rankedAchievers = achievers.filter((ach) => ach.name && (ach.title || ach.scoreOrBadge));

  // Helper for rank pill badge styling
  const getRankBadge = (title = '', index = 0) => {
    const t = (title || '').toLowerCase();
    if (t.includes('1st') || index === 0) {
      return (
        <span className="bg-[#FFF8EE] text-[#D97706] border border-[#FDE68A] px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5 shrink-0 shadow-xs">
          <Star className="w-3.5 h-3.5 fill-[#D97706] stroke-[#D97706]" />
          {title || '1st Rank'}
        </span>
      );
    }
    if (t.includes('2nd') || index === 1) {
      return (
        <span className="bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1] px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5 shrink-0">
          <Star className="w-3.5 h-3.5 fill-[#94A3B8] stroke-[#94A3B8]" />
          {title || '2nd Rank'}
        </span>
      );
    }
    if (t.includes('3rd') || index === 2) {
      return (
        <span className="bg-[#FFEDD5] text-[#C2410C] border border-[#FDBA74] px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5 shrink-0">
          <Star className="w-3.5 h-3.5 fill-[#D97706] stroke-[#D97706]" />
          {title || '3rd Rank'}
        </span>
      );
    }
    return (
      <span className="bg-[#F5F1EC] text-[#7D7067] border border-[#E8DCD5] px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5 shrink-0">
        {title || `Rank #${index + 1}`}
      </span>
    );
  };

  // STUDENT VIEW CONTAINER
  if (!isTeacher) {
    return (
      <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
        <Navbar />

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 pb-24 md:pb-12">
          {/* Header Section */}
          <div className="flex items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-7 h-7 text-[#7A1F1F]" />
              <h1 className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#33291F]">
                Leaderboard
              </h1>
            </div>
          </div>

          {/* Ranked Student List */}
          {loading ? (
            <div className="bg-white rounded-3xl p-12 border border-[#F2E6DF] shadow-sm text-center text-[#7D7067]">
              Loading leaderboard...
            </div>
          ) : rankedAchievers.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-[#F2E6DF] shadow-sm text-center space-y-3 my-4 max-w-md mx-auto">
              <Trophy className="w-12 h-12 text-[#7A1F1F]/40 mx-auto" />
              <h3 className="text-base font-extrabold text-[#33291F]">No rankings posted yet</h3>
              <p className="text-xs text-[#7D7067] leading-relaxed">
                Rankings have not been posted by your teachers yet. Check back soon!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {rankedAchievers.map((ach, index) => (
                <div
                  key={ach._id}
                  className="bg-white rounded-3xl p-6 border border-[#F2E6DF] shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      {ach.profilePicUrl ? (
                        <img
                          src={ach.profilePicUrl}
                          alt={ach.name}
                          className="w-12 h-12 rounded-full object-cover border border-[#F2E6DF] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-[#FDF4F0] text-[#7A1F1F] font-extrabold flex items-center justify-center text-base border border-[#F5E0D8] shrink-0">
                          {(ach.name || 'S')[0].toUpperCase()}
                        </div>
                      )}

                      <div>
                        <h3 className="font-extrabold text-base text-[#33291F]">{ach.name}</h3>
                        <p className="text-xs text-[#7D7067] font-medium mt-0.5">
                          {ach.quizOrEvent || 'Quiz Achiever'}
                        </p>
                      </div>
                    </div>

                    {getRankBadge(ach.title, index)}
                  </div>

                  <div className="p-3 bg-[#FFFBF8] rounded-xl border border-[#F2E6DF] flex items-center justify-between text-xs font-bold">
                    <span className="text-[#7D7067]">Score</span>
                    <span className="text-[#2E7D32] text-sm font-extrabold">{ach.scoreOrBadge}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    );
  }

  // TEACHER VIEW CONTAINER (With Left Sidebar Shell)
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
            <Trophy className="w-6 h-6 text-[#7A1F1F]" />
            <h1 className="font-rounded font-extrabold text-xl sm:text-2xl text-[#33291F]">
              Leaderboard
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
          
          {/* Header Action Row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <button
                onClick={() => navigate('/teacher/dashboard')}
                className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer mb-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Dashboard
              </button>
              <h2 className="text-xl font-extrabold text-[#33291F]">
                Top Achievers & Winners
              </h2>
            </div>

            <button
              onClick={() => {
                setEditingAchiever(null);
                setIsModalOpen(true);
              }}
              className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-5 py-3 rounded-xl font-extrabold text-xs shadow-sm flex items-center gap-2 transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" /> Add Winner
            </button>
          </div>

          {/* Winner Cards List */}
          {loading ? (
            <div className="text-center py-12 text-[#7D7067]">Loading leaderboard data...</div>
          ) : rankedAchievers.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-[#F2E6DF] shadow-xs text-center space-y-3 max-w-md mx-auto">
              <Trophy className="w-12 h-12 text-[#7A1F1F]/40 mx-auto" />
              <h3 className="text-base font-extrabold text-[#33291F]">No winners added yet</h3>
              <p className="text-xs text-[#7D7067] leading-relaxed">
                Click "+ Add Winner" above to highlight top performing students on the leaderboard.
              </p>
              <button
                onClick={() => {
                  setEditingAchiever(null);
                  setIsModalOpen(true);
                }}
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-2.5 px-6 rounded-xl font-bold text-xs shadow-xs transition cursor-pointer"
              >
                + Add Winner
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {rankedAchievers.map((ach, index) => (
                <div
                  key={ach._id}
                  className="bg-white rounded-3xl p-6 border border-[#F2E6DF] shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition relative group"
                >
                  {/* Top Row: Avatar & Name on left, Rank Badge on right */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      {ach.profilePicUrl ? (
                        <img
                          src={ach.profilePicUrl}
                          alt={ach.name}
                          className="w-12 h-12 rounded-full object-cover border border-[#F2E6DF] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-[#FDF4F0] text-[#7A1F1F] font-extrabold flex items-center justify-center text-base border border-[#F5E0D8] shrink-0">
                          {(ach.name || 'S')[0].toUpperCase()}
                        </div>
                      )}

                      <div>
                        <h3 className="font-extrabold text-base text-[#33291F]">{ach.name}</h3>
                        <p className="text-xs text-[#7D7067] font-medium mt-0.5">
                          {ach.quizOrEvent || 'Quiz Achiever'}
                        </p>
                      </div>
                    </div>

                    {getRankBadge(ach.title, index)}
                  </div>

                  {/* Score Inset Row */}
                  <div className="p-3 bg-[#FFFBF8] rounded-xl border border-[#F2E6DF] flex items-center justify-between text-xs font-bold">
                    <span className="text-[#7D7067]">Score</span>
                    <span className="text-[#2E7D32] text-sm font-extrabold">{ach.scoreOrBadge}</span>
                  </div>

                  {/* Teacher Action Controls */}
                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#F2E6DF]">
                    <button
                      onClick={() => {
                        setEditingAchiever(ach);
                        setIsModalOpen(true);
                      }}
                      className="p-1 text-[#7D7067] hover:text-[#7A1F1F] transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="Edit Winner"
                    >
                      <Edit className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => handleDeleteAchiever(ach._id)}
                      className="p-1 text-[#7D7067] hover:text-red-600 transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="Delete Winner"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Achiever Edit/Create Modal */}
      <AchieverModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={() => fetchAchievers()}
        editingAchiever={editingAchiever}
      />
    </div>
  );
};

export default Scoreboard;
