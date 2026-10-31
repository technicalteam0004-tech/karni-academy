import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ProfileImageModal from './ProfileImageModal';
import {
  LogOut,
  User,
  ShieldCheck,
  HelpCircle,
  Award,
  Video,
  LayoutGrid,
  GraduationCap,
} from 'lucide-react';

const Navbar = () => {
  const { user, logout, isTeacher } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate(isTeacher ? '/teacher/login' : '/student/login');
  };

  const currentPath = location.pathname;

  return (
    <header className={isTeacher ? "bg-gradient-to-r from-[#E8935C] to-[#D9762F] sticky top-0 z-50 w-full shadow-md" : "bg-[#FDF6F3] border-b border-[#F2E6DF] sticky top-0 z-50 w-full shadow-xs"}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">

        {/* Brand Logo & Name */}
        {isTeacher ? (
          <Link
            to="/teacher/dashboard"
            className="flex items-center gap-2.5 hover:opacity-90 transition group"
          >
            <img
              src="/karniacademy.png"
              alt="Karni Academy"
              className="h-9 w-9 object-cover rounded-xl border border-white/80 shadow-sm"
            />
            <div className="flex flex-col">
              <span className="font-rounded font-bold text-lg leading-tight text-white tracking-wide">
                Karni Academy
              </span>
              <span className="text-[10px] font-semibold tracking-wider text-amber-100/90 uppercase leading-none mt-0.5">
                Faculty Admin
              </span>
            </div>
          </Link>
        ) : (
          <Link
            to="/student/dashboard"
            className="flex items-center gap-2.5 hover:opacity-90 transition group shrink-0"
          >
            <img
              src="/karniacademy.png"
              alt="Karni Academy"
              className="w-10 h-10 object-cover rounded-xl border border-[#F2E6DF] shadow-xs"
            />
            <div className="flex flex-col">
              <span className="font-rounded font-extrabold text-base leading-tight text-[#33291F]">
                Karni Academy
              </span>
              <span className="text-[10px] font-bold text-[#7A1F1F] uppercase leading-none mt-0.5">
                Student Portal
              </span>
            </div>
          </Link>
        )}

        {/* Center Navigation Pill Bar for Laptop / Desktop Screen (hidden md:flex) */}
        {isTeacher ? (
          <nav className="hidden md:flex items-center gap-1.5 bg-black/10 p-1 rounded-full backdrop-blur-sm border border-white/20">
            <Link
              to="/teacher/dashboard"
              className={`px-4 py-1.5 rounded-full font-semibold text-xs transition-all duration-200 ${
                currentPath === '/teacher/dashboard'
                  ? 'bg-white text-[#D9762F] shadow-sm'
                  : 'text-amber-50 hover:text-white hover:bg-white/10'
              }`}
            >
              Dashboard
            </Link>

            <Link
              to="/teacher/students"
              className={`px-4 py-1.5 rounded-full font-semibold text-xs transition-all duration-200 ${
                currentPath === '/teacher/students'
                  ? 'bg-white text-[#D9762F] shadow-sm'
                  : 'text-amber-50 hover:text-white hover:bg-white/10'
              }`}
            >
              Students
            </Link>

            <Link
              to="/teacher/quiz/create"
              className={`px-4 py-1.5 rounded-full font-semibold text-xs transition-all duration-200 ${
                currentPath.includes('/quiz')
                  ? 'bg-white text-[#D9762F] shadow-sm'
                  : 'text-amber-50 hover:text-white hover:bg-white/10'
              }`}
            >
              Quizzes
            </Link>

            <Link
              to="/teacher/videos"
              className={`px-4 py-1.5 rounded-full font-semibold text-xs transition-all duration-200 ${
                currentPath === '/teacher/videos'
                  ? 'bg-white text-[#D9762F] shadow-sm'
                  : 'text-amber-50 hover:text-white hover:bg-white/10'
              }`}
            >
              Videos
            </Link>

            <Link
              to="/teacher/scoreboard"
              className={`px-4 py-1.5 rounded-full font-semibold text-xs transition-all duration-200 ${
                currentPath === '/teacher/scoreboard'
                  ? 'bg-white text-[#D9762F] shadow-sm'
                  : 'text-amber-50 hover:text-white hover:bg-white/10'
              }`}
            >
              Leaderboard
            </Link>
          </nav>
        ) : (
          <nav className="hidden md:flex items-center gap-1 bg-[#F5F1EC] p-1 rounded-full border border-[#E8DCD5]">
            <Link
              to="/student/dashboard"
              className={`px-4 py-1.5 rounded-full font-extrabold text-xs transition-all duration-200 ${
                currentPath === '/student/dashboard'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              Dashboard
            </Link>

            <Link
              to="/student/my-submissions"
              className={`px-4 py-1.5 rounded-full font-extrabold text-xs transition-all duration-200 ${
                currentPath === '/student/my-submissions'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              Quizzes
            </Link>

            <Link
              to="/scoreboard"
              className={`px-4 py-1.5 rounded-full font-extrabold text-xs transition-all duration-200 ${
                currentPath === '/scoreboard'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              Leaderboard
            </Link>

            <Link
              to="/student/videos"
              className={`px-4 py-1.5 rounded-full font-extrabold text-xs transition-all duration-200 ${
                currentPath === '/student/videos'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              Videos
            </Link>

            <Link
              to="/student/profile"
              className={`px-4 py-1.5 rounded-full font-extrabold text-xs transition-all duration-200 ${
                currentPath === '/student/profile'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              Profile
            </Link>
          </nav>
        )}

        {/* Right User Info & Profile Avatar */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate(isTeacher ? '/teacher/profile' : '/student/profile')}
            className="focus:outline-none group relative cursor-pointer flex items-center gap-2"
            title="Go to Profile Settings"
          >
            <span className="hidden sm:block text-right text-xs font-bold text-[#33291F]">
              {user.name || user.username || 'Student'}
            </span>
            {user.profilePicUrl ? (
              <img
                src={user.profilePicUrl}
                alt="Profile Avatar"
                className="w-9 h-9 rounded-full object-cover border-2 border-[#7A1F1F]/20 shadow-xs group-hover:scale-105 transition"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-extrabold text-xs shadow-xs group-hover:scale-105 transition">
                {(user.name || user.username || 'S')[0].toUpperCase()}
              </div>
            )}
          </button>
        </div>

      </div>

      {/* Full Page Profile Picture Modal */}
      <ProfileImageModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </header>
  );
};

export default Navbar;
