import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Skeleton, SkeletonCard } from './Skeleton';

const ProtectedRoute = ({ children, allowedRole }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDF6F3] p-6 max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-12 w-48" />
        <SkeletonCard />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={allowedRole === 'teacher' ? '/teacher/login' : '/student/login'} replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return (
      <Navigate
        to={user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard'}
        replace
      />
    );
  }

  return children;
};

export default ProtectedRoute;
