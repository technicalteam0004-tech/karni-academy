import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LayoutGrid, HelpCircle, Video, User, Trophy } from 'lucide-react';

const BottomNav = () => {
  const { user, isTeacher } = useAuth();
  const location = useLocation();

  if (!user || location.pathname.includes('/login') || location.pathname.includes('/register')) return null;

  const currentPath = location.pathname;

  const studentNavItems = [
    {
      label: 'Home',
      path: '/student/dashboard',
      icon: LayoutGrid,
    },
    {
      label: 'Quizzes',
      path: '/student/my-submissions',
      icon: HelpCircle,
    },
    {
      label: 'Leaderboard',
      path: '/scoreboard',
      icon: Trophy,
    },
    {
      label: 'Videos',
      path: '/student/videos',
      icon: Video,
    },
    {
      label: 'Profile',
      path: '/student/profile',
      icon: User,
    },
  ];

  const teacherNavItems = [
    {
      label: 'Home',
      path: '/teacher/dashboard',
      icon: LayoutGrid,
    },
    {
      label: 'Quizzes',
      path: '/teacher/quiz/create',
      icon: HelpCircle,
    },
    {
      label: 'Leaderboard',
      path: '/teacher/scoreboard',
      icon: Trophy,
    },
    {
      label: 'Videos',
      path: '/teacher/videos',
      icon: Video,
    },
    {
      label: 'Profile',
      path: '/teacher/profile',
      icon: User,
    },
  ];

  const navItems = isTeacher ? teacherNavItems : studentNavItems;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FFFBF7] border-t border-[#F5EBE1] px-1.5 py-1.5 flex justify-around items-center shadow-xl">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentPath === item.path || (item.path.includes('scoreboard') && currentPath.includes('scoreboard'));

        return (
          <Link
            key={item.label}
            to={item.path}
            className="flex-1 flex flex-col items-center justify-center transition-all duration-200"
          >
            {isActive ? (
              <div className="bg-gradient-to-r from-[#E8935C] to-[#D9762F] text-white px-3 py-1.5 rounded-2xl flex flex-col items-center justify-center min-w-[58px] shadow-sm transition-all scale-105">
                <Icon className="w-4 h-4 stroke-[2.2]" />
                <span className="text-[9.5px] font-bold leading-tight mt-0.5 tracking-tight">
                  {item.label}
                </span>
              </div>
            ) : (
              <div className="px-1.5 py-1 flex flex-col items-center justify-center min-w-[46px] text-[#8C7E72] hover:text-[#D9762F] transition-colors">
                <Icon className="w-4 h-4 stroke-[1.75]" />
                <span className="text-[9.5px] font-medium leading-tight mt-0.5">
                  {item.label}
                </span>
              </div>
            )}
          </Link>
        );
      })}
    </nav>
  );
};

export default BottomNav;
