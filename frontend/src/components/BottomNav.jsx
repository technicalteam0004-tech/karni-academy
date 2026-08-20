import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LayoutGrid, HelpCircle, Video, User } from 'lucide-react';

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
      label: 'Quizzes',
      path: '/student/my-submissions',
      icon: HelpCircle,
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
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FAF9F5] border-t border-[#E5E7DD] px-3 py-1.5 flex justify-around items-center shadow-lg">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentPath === item.path;

        return (
          <Link
            key={item.label}
            to={item.path}
            className="flex-1 flex flex-col items-center justify-center transition-all duration-200"
          >
            {isActive ? (
              <div className="bg-[#EBE5D8] px-5 py-1.5 rounded-full flex flex-col items-center justify-center min-w-[76px] transition-all">
                <Icon className="w-5 h-5 text-[#2B3A28]" />
                <span className="text-[11px] font-bold text-[#2B3A28] leading-tight mt-0.5">
                  {item.label}
                </span>
              </div>
            ) : (
              <div className="px-3 py-1.5 flex flex-col items-center justify-center min-w-[64px] text-[#6B7280] hover:text-[#2B3A28]">
                <Icon className="w-5 h-5 stroke-[1.75]" />
                <span className="text-[11px] font-medium leading-tight mt-0.5">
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
