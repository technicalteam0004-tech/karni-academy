import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  GraduationCap,
  BookOpen,
  Video,
  LogOut,
  User,
  PlusCircle,
  BarChart3,
  Award,
  ShieldCheck,
} from 'lucide-react';

const Navbar = () => {
  const { user, logout, isTeacher } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate(isTeacher ? '/teacher/login' : '/student/login');
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header className="calm-navbar sticky top-0 z-50 w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">

        {/* Brand Logo */}
        <Link
          to={isTeacher ? '/teacher/dashboard' : '/student/dashboard'}
          className="flex items-center gap-2.5 text-[#2B2E27] hover:opacity-80 transition"
        >
          <div className="w-10 h-10 rounded-2xl bg-[#6B8058] text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-lg leading-tight block text-[#2B2E27]">
              Karni Academy
            </span>
            <span className="text-[10px] font-semibold tracking-wider text-[#7A7D73] uppercase block">
              {isTeacher ? 'Faculty Portal' : 'Student Portal'}
            </span>
          </div>
        </Link>

        {/* Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1.5 bg-[#E4E7DD] p-1 rounded-full">
          {isTeacher ? (
            <>
              <Link
                to="/teacher/dashboard"
                className={`px-4 py-1.5 rounded-full font-medium text-xs flex items-center gap-1.5 transition ${isActive('/teacher/dashboard')
                    ? 'bg-[#6B8058] text-white shadow-sm'
                    : 'text-[#7A7D73] hover:text-[#2B2E27]'
                  }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Dashboard
              </Link>

              <Link
                to="/teacher/quiz/create"
                className={`px-4 py-1.5 rounded-full font-medium text-xs flex items-center gap-1.5 transition ${isActive('/teacher/quiz/create')
                    ? 'bg-[#6B8058] text-white shadow-sm'
                    : 'text-[#7A7D73] hover:text-[#2B2E27]'
                  }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Create Quiz
              </Link>

              <Link
                to="/teacher/videos"
                className={`px-4 py-1.5 rounded-full font-medium text-xs flex items-center gap-1.5 transition ${isActive('/teacher/videos')
                    ? 'bg-[#6B8058] text-white shadow-sm'
                    : 'text-[#7A7D73] hover:text-[#2B2E27]'
                  }`}
              >
                <Video className="w-3.5 h-3.5" />
                Videos
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/student/dashboard"
                className={`px-4 py-1.5 rounded-full font-medium text-xs flex items-center gap-1.5 transition ${isActive('/student/dashboard')
                    ? 'bg-[#6B8058] text-white shadow-sm'
                    : 'text-[#7A7D73] hover:text-[#2B2E27]'
                  }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Quizzes
              </Link>

              <Link
                to="/student/my-submissions"
                className={`px-4 py-1.5 rounded-full font-medium text-xs flex items-center gap-1.5 transition ${isActive('/student/my-submissions')
                    ? 'bg-[#6B8058] text-white shadow-sm'
                    : 'text-[#7A7D73] hover:text-[#2B2E27]'
                  }`}
              >
                <Award className="w-3.5 h-3.5" />
                My Scores
              </Link>

              <Link
                to="/student/videos"
                className={`px-4 py-1.5 rounded-full font-medium text-xs flex items-center gap-1.5 transition ${isActive('/student/videos')
                    ? 'bg-[#6B8058] text-white shadow-sm'
                    : 'text-[#7A7D73] hover:text-[#2B2E27]'
                  }`}
              >
                <Video className="w-3.5 h-3.5" />
                Videos
              </Link>
            </>
          )}
        </nav>

        {/* User Profile Badge & Logout */}
        <div className="flex items-center gap-3">
          <Link
            to={isTeacher ? '/teacher/profile' : '/student/profile'}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E4E7DD] text-[#2B2E27] hover:bg-[#EBE5D8] transition"
            title="Profile Settings"
          >
            {isTeacher ? (
              <ShieldCheck className="w-4 h-4 text-[#6B8058]" />
            ) : (
              <User className="w-4 h-4 text-[#6B8058]" />
            )}
            <div className="flex flex-col text-left">
              <span className="text-xs font-bold leading-tight text-[#2B2E27]">
                {user.name || user.username}
              </span>
              <span className="text-[10px] text-[#7A7D73] leading-none">
                {isTeacher ? 'Faculty Admin' : `Roll: ${user.rollNo}`}
              </span>
            </div>
          </Link>

          <button
            onClick={handleLogout}
            className="p-2 rounded-full text-[#7A7D73] hover:text-[#9B3C3C] hover:bg-[#FDF2F2] transition"
            title="Logout"
          >
            <LogOut className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
