import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LayoutGrid, HelpCircle, Video, User, Trophy, Users } from 'lucide-react';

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
      label: 'Quizzes',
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
      label: 'Students',
      path: '/teacher/students',
      icon: Users,
    },
    {
      label: 'Quizzes',
      path: '/teacher/quizzes',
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
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FDF6F3] border-t border-[#F2E6DF] px-3 py-2.5 flex justify-around items-center shadow-lg">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive =
          currentPath === item.path ||
          (item.path.includes('scoreboard') && currentPath.includes('scoreboard')) ||
          (item.path === '/teacher/quizzes' && currentPath.includes('/quiz'));

        return (
          <Link
            key={item.label}
            to={item.path}
            title={item.label}
            className="flex items-center justify-center transition-all duration-200"
          >
            {isActive ? (
              <div className="bg-[#7A1F1F] text-white p-2.5 rounded-full shadow-md flex items-center justify-center">
                <Icon className="w-5 h-5 stroke-[2.5]" />
              </div>
            ) : (
              <div className="p-2 text-[#7A1F1F] hover:text-[#611616] hover:bg-[#FDF4F0] rounded-full flex items-center justify-center transition">
                <Icon className="w-5 h-5 stroke-[2]" />
              </div>
            )}
          </Link>
        );
      })}
    </nav>
  );
};

export default BottomNav;
