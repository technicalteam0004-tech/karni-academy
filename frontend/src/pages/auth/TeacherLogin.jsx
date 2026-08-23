import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { User, Lock, Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react';

const TeacherLogin = () => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [rememberMe, setRememberMe] = useState(false);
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
    <div className="min-h-screen bg-[#FDF6F3] flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-[#33291F]">
      
      {/* Top Section: Circular Logo Badge & Heading */}
      <div className="flex flex-col items-center text-center max-w-md w-full">
        {/* Circular Logo Badge */}
        <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full shadow-md overflow-hidden shrink-0 flex items-center justify-center">
          <img
            src="/karniacademy.png"
            alt="Karni Academy"
            className="w-full h-full object-contain scale-[1.15]"
          />
        </div>

        {/* Heading & Subtitle */}
        <h1 className="font-rounded font-extrabold text-3xl sm:text-4xl text-[#7A1F1F] tracking-tight mt-5">
          Faculty Portal
        </h1>
        <p className="text-sm font-semibold text-[#7D7067] mt-1.5">
          Welcome back to Karni Academy
        </p>
      </div>

      {/* Main Card Container */}
      <div className="w-full max-w-[440px] mt-6 bg-white rounded-2xl p-6 sm:p-8 border border-[#F2E6DF] shadow-md relative text-left">
        
        {/* Error Alert */}
        {error && (
          <div className="mb-4 flex items-center gap-2.5 p-3.5 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs rounded-xl animate-fadeIn">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Field 1: Faculty Username */}
          <div>
            <label className="text-xs font-bold text-[#33291F] mb-1.5 block">
              Faculty Username
            </label>
            <div className="relative">
              <User className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
              <input
                type="text"
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError(''); }}
                placeholder="Username"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                required
              />
            </div>
          </div>

          {/* Field 2: Password with Forgot Password link */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#33291F]">
                Password
              </label>
              <button
                type="button"
                onClick={() => alert('Please contact administrative support to reset faculty credentials.')}
                className="text-xs font-semibold text-[#7A1F1F] hover:underline focus:outline-none"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                placeholder="••••••••"
                className="w-full pl-11 pr-11 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A09387] hover:text-[#33291F] transition focus:outline-none"
                aria-label="Toggle password visibility"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {/* Checkbox: Remember me */}
          <div className="flex items-center gap-2.5 pt-1">
            <input
              type="checkbox"
              id="rememberTeacher"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 accent-[#7A1F1F] rounded cursor-pointer"
            />
            <label htmlFor="rememberTeacher" className="text-xs font-medium text-[#6B5E54] cursor-pointer">
              Remember me on this device
            </label>
          </div>

          {/* Demo Credentials Pill */}
          <div className="p-3 bg-[#FDF4F0] rounded-xl border border-[#F2E0D8] text-xs text-[#7D7067] text-center">
            Demo Credentials: <span className="font-bold text-[#7A1F1F]">admin</span> / <span className="font-bold text-[#7A1F1F]">admin123</span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-6 rounded-xl bg-[#7A1F1F] hover:bg-[#611616] text-[#ffffff] font-bold text-sm tracking-wide shadow-md transition-all duration-200 cursor-pointer disabled:opacity-50 mt-2"
          >
            {loading ? 'Signing in...' : 'Sign In as Teacher'}
          </button>
        </form>
      </div>

      {/* Footer (Outside Card) */}
      <div className="text-center text-xs sm:text-sm text-[#7D7067] font-medium mt-6 space-y-2">
        <div>
          Need assistance?{' '}
          <span className="font-bold text-[#7A1F1F]">Contact Administrator</span>
        </div>
        <div>
          <Link
            to="/student/login"
            className="text-xs font-bold text-[#7A1F1F] hover:underline inline-flex items-center gap-1 transition"
          >
            Switch to Student Login <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

    </div>
  );
};

export default TeacherLogin;
