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
      label: 'Dashboard',
      path: '/student/dashboard',
      icon: LayoutGrid,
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
      label: 'Submissions',
      path: '/student/my-submissions',
      icon: HelpCircle,
    },
    {
      label: 'Profile',
      path: '/student/profile',
      icon: User,
    },
  ];

  const teacherNavItems = [
    {
      label: 'Dashboard',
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
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FDF6F3] border-t border-[#F2E6DF] px-2 py-2 flex justify-around items-center shadow-lg">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentPath === item.path || (item.path.includes('scoreboard') && currentPath.includes('scoreboard'));

        return (
          <Link
            key={item.label}
            to={item.path}
            className="flex items-center justify-center transition-all duration-200"
          >
            {isActive ? (
              <div className="bg-[#F5B027] text-white px-3.5 py-1.5 rounded-full font-bold text-xs flex items-center gap-1.5 shadow-md">
                <Icon className="w-4 h-4 stroke-[2.5]" />
                <span className="text-[11px] leading-none">{item.label}</span>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-[#7D7067] hover:text-[#33291F] px-2 py-1 transition">
                <Icon className="w-5 h-5 stroke-[1.75]" />
                <span className="text-[10px] font-semibold mt-0.5">{item.label}</span>
              </div>
            )}
          </Link>
        );
      })}
    </nav>
  );
};

export default BottomNav;
