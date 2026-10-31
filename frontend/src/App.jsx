import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import BottomNav from './components/BottomNav';

// Auth Pages
import StudentRegister from './pages/auth/StudentRegister';
import StudentLogin from './pages/auth/StudentLogin';
import TeacherLogin from './pages/auth/TeacherLogin';

// Shared / Settings Pages
import ProfileSettings from './pages/ProfileSettings';

// Teacher Pages
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import TeacherStudents from './pages/teacher/TeacherStudents';
import QuizEditor from './pages/teacher/QuizEditor';
import QuizResults from './pages/teacher/QuizResults';
import TeacherVideos from './pages/teacher/TeacherVideos';

// Student Pages
import StudentDashboard from './pages/student/StudentDashboard';
import QuizAttempt from './pages/student/QuizAttempt';
import StudentSubmissions from './pages/student/StudentSubmissions';
import StudentVideos from './pages/student/StudentVideos';
import Scoreboard from './pages/Scoreboard';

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

        {/* Global Bottom Navigation Bar */}
        <BottomNav />
      </Router>
    </AuthProvider>
  );
}

export default App;

