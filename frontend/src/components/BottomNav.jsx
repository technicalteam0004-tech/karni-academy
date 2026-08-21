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
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-gradient-to-r from-[#E8935C] to-[#D9762F] border-t border-white/20 px-2 py-2.5 flex justify-around items-center shadow-2xl">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentPath === item.path || (item.path.includes('scoreboard') && currentPath.includes('scoreboard'));

        return (
          <Link
            key={item.label}
            to={item.path}
            className="flex-1 flex flex-col items-center justify-center transition-all duration-300"
          >
            <div
              className={`flex flex-col items-center justify-center transition-all duration-300 ${
                isActive
                  ? '-translate-y-2 text-white font-extrabold scale-110'
                  : 'translate-y-0 text-white/70 hover:text-white'
              }`}
            >
              <Icon className={isActive ? 'w-5 h-5 text-white stroke-[2.75]' : 'w-4.5 h-4.5 text-white/80 stroke-[1.75]'} />
              <span className={isActive ? 'text-[10.5px] font-bold text-white leading-tight mt-0.5 tracking-tight' : 'text-[9.5px] font-medium text-white/80 leading-tight mt-0.5'}>
                {item.label}
              </span>
            </div>
          </Link>
        );
      })}
    </nav>
  );
};

export default BottomNav;
