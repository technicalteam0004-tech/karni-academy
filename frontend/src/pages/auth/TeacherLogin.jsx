import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { User, Lock, Eye, EyeOff, BookOpen, AlertCircle } from 'lucide-react';

const TeacherLogin = () => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { loginTeacher } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username || !password) {
      setError('Please enter your username and password.');
      return;
    }

    try {
      setLoading(true);
      await loginTeacher(username, password);
      navigate('/teacher/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid username or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex items-center justify-center p-3 sm:p-6">
      {/* Mobile Frame Container */}
      <div className="max-w-[430px] w-full warm-auth-card overflow-hidden relative shadow-2xl border border-[#EAE7DF]/80">
        
        {/* TOP SECTION: Warm Gradient Curved/Wave Header */}
        <div className="relative bg-gradient-to-br from-[#E8935C] to-[#D9762F] pt-9 pb-16 px-6 text-center overflow-hidden">
          
          {/* Decorative detail */}
          <div className="absolute top-4 right-4 text-white/20 pointer-events-none">
            <BookOpen className="w-16 h-16 stroke-[1.25]" />
          </div>

          {/* Secondary Layered Wave */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <svg
              className="absolute bottom-0 left-0 w-full h-16 text-[#F2B77E]/40"
              viewBox="0 0 500 150"
              preserveAspectRatio="none"
            >
              <path
                d="M0,30 C150,90 350,-10 500,60 L500,150 L0,150 Z"
                fill="currentColor"
              />
            </svg>
          </div>

          {/* Centered Logo & Headline */}
          <div className="relative z-10 flex flex-col items-center justify-center space-y-2.5">
            <img
              src="/karniacademy.png"
              alt="Karni Academy"
              className="h-14 w-14 sm:h-16 sm:w-16 object-cover rounded-2xl border-2 border-white shadow-md"
            />
            
            <div className="pt-1">
              <h1 className="font-rounded text-2xl sm:text-3xl font-semibold text-white tracking-wide drop-shadow-sm">
                TEACHER PORTAL
              </h1>
              <p className="text-xs font-medium text-amber-100/90 tracking-wide mt-0.5">
                Faculty & Administration Sign In
              </p>
            </div>
          </div>

          {/* Primary Foreground Hand-Tuned Asymmetric Wave */}
          <div className="absolute bottom-0 left-0 right-0 w-full leading-none z-10">
            <svg
              className="w-full h-12 text-[#FFFBF7]"
              viewBox="0 0 500 120"
              preserveAspectRatio="none"
            >
              <path
                d="M0,45 C120,105 280,20 500,75 L500,120 L0,120 Z"
                fill="currentColor"
              />
            </svg>
          </div>
        </div>

        {/* CONTENT AREA: Warm off-white */}
        <div className="bg-[#FFFBF7] px-6 sm:px-8 pb-8 pt-2 relative z-20 space-y-5">
          
          {error && (
            <div className="flex items-center gap-2.5 p-3.5 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs rounded-2xl">
              <AlertCircle className="w-4 h-4 flex-shrink-0 stroke-[1.5]" />
              <span>{error}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Input 1: Teacher Username */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#8C7E72] uppercase tracking-wider pl-1">
                Faculty Username
              </label>
              <div className="relative">
                <User className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] stroke-[1.5]" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => { setUsername(e.target.value); setError(''); }}
                  placeholder="Username"
                  className="warm-input"
                  required
                />
              </div>
            </div>

            {/* Input 2: Password */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#8C7E72] uppercase tracking-wider pl-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] stroke-[1.5]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                  placeholder="••••••••"
                  className="warm-input pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] hover:text-[#33291F] transition focus:outline-none"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 stroke-[1.5]" />
                  ) : (
                    <Eye className="w-4 h-4 stroke-[1.5]" />
                  )}
                </button>
              </div>
            </div>

            {/* Default Demo Info Pill */}
            <div className="p-3 bg-[#F5F1EC] rounded-xl text-xs text-[#8C7E72] text-center">
              Demo Admin: <span className="font-semibold text-[#33291F]">admin</span> / <span className="font-semibold text-[#33291F]">admin123</span>
            </div>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={loading}
              className="btn-marigold mt-2"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Navigation Link */}
          <div className="pt-4 border-t border-[#EAE7DF] text-center text-xs text-[#8C7E72]">
            <p>
              Are you a student?{' '}
              <Link to="/student/login" className="text-[#D9762F] font-semibold hover:underline">
                Sign in here
              </Link>
            </p>
          </div>

        </div>
      </div>
    </div>
  );
};

export default TeacherLogin;

