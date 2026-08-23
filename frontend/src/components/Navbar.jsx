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
  Bell,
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
          <div className="flex items-center justify-between w-full">
            {/* Left: Graduation Cap Icon */}
            <div className="flex items-center">
              <GraduationCap className="w-6 h-6 text-[#7A1F1F]" />
            </div>

            {/* Center: Small Rounded Square Logo */}
            <Link to="/student/dashboard" className="flex items-center justify-center">
              <img
                src="/karniacademy.png"
                alt="Karni Academy"
                className="w-10 h-10 object-cover rounded-xl border border-[#F2E6DF] shadow-xs hover:opacity-90 transition"
              />
            </Link>

            {/* Right: Circular Profile Avatar (Navigates to Profile Page) */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/student/profile')}
                className="focus:outline-none group relative cursor-pointer"
                title="Go to Profile"
              >
                {user.profilePicUrl ? (
                  <img
                    src={user.profilePicUrl}
                    alt="Profile Avatar"
                    className="w-9 h-9 rounded-full object-cover border-2 border-[#7A1F1F]/20 shadow-xs group-hover:scale-105 transition"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-bold text-xs shadow-xs group-hover:scale-105 transition">
                    {(user.name || user.username || 'S')[0].toUpperCase()}
                  </div>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Center Navigation Pill Bar for Laptop / Desktop (Teacher only or Desktop) */}
        {isTeacher && (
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
        )}

        {/* Right User Info (Teacher View) */}
        {isTeacher && (
          <div className="flex items-center gap-3">
            <Link
              to="/teacher/profile"
              className="text-right hidden sm:block text-white hover:opacity-90 transition"
              title="Profile Settings"
            >
              <span className="text-xs font-bold block text-white leading-tight">
                {user.username || 'Teacher Faculty'}
              </span>
              <span className="text-[10px] text-amber-100/90 font-medium leading-none block">
                Teacher Faculty
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              className="focus:outline-none group relative cursor-pointer"
              title="View & Edit Profile Photo"
            >
              {user.profilePicUrl ? (
                <img
                  src={user.profilePicUrl}
                  alt="Profile Avatar"
                  className="w-9 h-9 rounded-full object-cover border-2 border-white/80 shadow-md group-hover:scale-105 transition"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-white/20 border-2 border-white/60 text-white flex items-center justify-center font-bold text-xs shadow-md group-hover:scale-105 transition">
                  {(user.name || user.username || 'K')[0].toUpperCase()}
                </div>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Full Page Profile Picture Modal with Edit & Remove Photo */}
      <ProfileImageModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </header>
  );
};

export default Navbar;

