import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import BottomNav from './components/BottomNav';
import { SkeletonCard } from './components/Skeleton';

// Code-split routes per page so heavy teacher/quiz bundles stay out of initial load
const StudentRegister = lazy(() => import('./pages/auth/StudentRegister'));
const StudentLogin = lazy(() => import('./pages/auth/StudentLogin'));
const TeacherLogin = lazy(() => import('./pages/auth/TeacherLogin'));
const ProfileSettings = lazy(() => import('./pages/ProfileSettings'));
const TeacherDashboard = lazy(() => import('./pages/teacher/TeacherDashboard'));
const TeacherStudents = lazy(() => import('./pages/teacher/TeacherStudents'));
const TeacherQuizzes = lazy(() => import('./pages/teacher/TeacherQuizzes'));
const QuizEditor = lazy(() => import('./pages/teacher/QuizEditor'));
const QuizResults = lazy(() => import('./pages/teacher/QuizResults'));
const TeacherVideos = lazy(() => import('./pages/teacher/TeacherVideos'));
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'));
const QuizAttempt = lazy(() => import('./pages/student/QuizAttempt'));
const StudentSubmissions = lazy(() => import('./pages/student/StudentSubmissions'));
const StudentVideos = lazy(() => import('./pages/student/StudentVideos'));
const Scoreboard = lazy(() => import('./pages/Scoreboard'));

const RouteSkeletonFallback = () => (
  <div className="min-h-screen bg-[#FDF6F3] p-6 max-w-5xl mx-auto space-y-6">
    <SkeletonCard />
    <SkeletonCard />
  </div>
);

const ColdStartBanner = () => {
  const [wakingUp, setWakingUp] = useState(false);

  useEffect(() => {
    const handler = (evt) => setWakingUp(Boolean(evt?.detail));
    window.addEventListener('server:waking-up', handler);
    return () => window.removeEventListener('server:waking-up', handler);
  }, []);

  if (!wakingUp) return null;

  return (
    <div className="w-full bg-[#FFF8EE] border-b border-[#FDE68A] text-[#92400E] px-4 py-2.5 text-center text-xs font-bold">
      Server is waking up on free hosting (takes about 1 minute on the first visit)… Please wait, it will continue automatically.
    </div>
  );
};

// Root Route Redirect Handler
const RootRedirect = () => {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/student/login" replace />;
  return <Navigate to={user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard'} replace />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <ColdStartBanner />
        <Suspense fallback={<RouteSkeletonFallback />}>
          <Routes>
            {/* Root */}
            <Route path="/" element={<RootRedirect />} />

            {/* Student Auth */}
            <Route path="/student/register" element={<StudentRegister />} />
            <Route path="/student/login" element={<StudentLogin />} />

            {/* Teacher Auth */}
            <Route path="/teacher/login" element={<TeacherLogin />} />

            {/* Student Protected Routes */}
            <Route
              path="/student/dashboard"
              element={
                <ProtectedRoute allowedRole="student">
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/quiz/:id/attempt"
              element={
                <ProtectedRoute allowedRole="student">
                  <QuizAttempt />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/my-submissions"
              element={
                <ProtectedRoute allowedRole="student">
                  <StudentSubmissions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/videos"
              element={
                <ProtectedRoute allowedRole="student">
                  <StudentVideos />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/profile"
              element={
                <ProtectedRoute allowedRole="student">
                  <ProfileSettings />
                </ProtectedRoute>
              }
            />

            {/* Teacher Protected Routes */}
            <Route
              path="/teacher/dashboard"
              element={
                <ProtectedRoute allowedRole="teacher">
                  <TeacherDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/students"
              element={
                <ProtectedRoute allowedRole="teacher">
                  <TeacherStudents />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/quizzes"
              element={
                <ProtectedRoute allowedRole="teacher">
                  <TeacherQuizzes />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/quiz/create"
              element={
                <ProtectedRoute allowedRole="teacher">
                  <QuizEditor />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/quiz/:id/edit"
              element={
                <ProtectedRoute allowedRole="teacher">
                  <QuizEditor />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/quiz/:id/results"
              element={
                <ProtectedRoute allowedRole="teacher">
                  <QuizResults />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/videos"
              element={
                <ProtectedRoute allowedRole="teacher">
                  <TeacherVideos />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/profile"
              element={
                <ProtectedRoute allowedRole="teacher">
                  <ProfileSettings />
                </ProtectedRoute>
              }
            />

            {/* Leaderboard Route */}
            <Route
              path="/scoreboard"
              element={
                <ProtectedRoute allowedRole="student">
                  <Scoreboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/scoreboard"
              element={
                <ProtectedRoute allowedRole="teacher">
                  <Scoreboard />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>

        {/* Global Bottom Navigation Bar */}
        <BottomNav />
      </Router>
    </AuthProvider>
  );
}

export default App;
