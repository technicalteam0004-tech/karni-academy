import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { User, Lock, Eye, EyeOff, GraduationCap, AlertCircle } from 'lucide-react';

const StudentLogin = () => {
  const [rollNo, setRollNo] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { loginStudent } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!rollNo || !password) {
      setError('Please enter your Roll Number / Username and Password.');
      return;
    }

    if (!acceptTerms) {
      setError('Please accept the policy and terms to continue.');
      return;
    }

    try {
      setLoading(true);
      await loginStudent(rollNo, password);
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid roll number or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex items-center justify-center p-3 sm:p-6">
      {/* Mobile Frame Container */}
      <div className="max-w-[430px] w-full warm-auth-card overflow-hidden relative shadow-2xl border border-[#EAE7DF]/80">
        
        {/* TOP SECTION: Warm Gradient Curved/Wave Header (Top ~38% height) */}
        <div className="relative bg-gradient-to-br from-[#E8935C] to-[#D9762F] pt-9 pb-16 px-6 text-center overflow-hidden">
          
          {/* Subtle signature detail: low opacity thin white outline icon offset to top right */}
          <div className="absolute top-4 right-4 text-white/20 pointer-events-none">
            <GraduationCap className="w-16 h-16 stroke-[1.25]" />
          </div>

          {/* Secondary Layered Wave behind for fabric-like depth */}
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
            <div className="bg-white/95 p-2.5 rounded-2xl shadow-md backdrop-blur-sm border border-white/40 inline-flex items-center justify-center">
              <img
                src="/karniacademy.png"
                alt="Karni Academy"
                className="h-12 w-auto object-contain"
              />
            </div>
            
            <div className="pt-1">
              <h1 className="font-rounded text-2xl sm:text-3xl font-semibold text-white tracking-wide drop-shadow-sm">
                WELCOME BACK
              </h1>
              <p className="text-xs font-medium text-amber-100/90 tracking-wide mt-0.5">
                Karni Academy • Student Portal
              </p>
            </div>
          </div>

          {/* Primary Foreground Hand-Tuned Asymmetric Wave (dips lower on left side) */}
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

        {/* CONTENT AREA: Warm off-white #FFFBF7 */}
        <div className="bg-[#FFFBF7] px-6 sm:px-8 pb-8 pt-2 relative z-20 space-y-5">
          
          {error && (
            <div className="flex items-center gap-2.5 p-3.5 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs rounded-2xl animate-shake">
              <AlertCircle className="w-4 h-4 flex-shrink-0 stroke-[1.5]" />
              <span>{error}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Input 1: Username / Roll Number */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#8C7E72] uppercase tracking-wider pl-1">
                Username / Roll Number
              </label>
              <div className="relative">
                <User className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] stroke-[1.5]" />
                <input
                  type="text"
                  value={rollNo}
                  onChange={(e) => { setRollNo(e.target.value); setError(''); }}
                  placeholder="e.g. STU1024"
                  className="warm-input"
                  required
                />
              </div>
            </div>

            {/* Input 3: Password + Eye Toggle */}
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

            {/* Checkbox + Terms */}
            <div className="flex items-center gap-2.5 pt-1">
              <input
                type="checkbox"
                id="terms"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="w-4 h-4 rounded border-[#D9D0C7] text-[#D9762F] focus:ring-[#E8935C] accent-[#D9762F] cursor-pointer"
              />
              <label htmlFor="terms" className="text-xs text-[#8C7E72] cursor-pointer select-none">
                I accept the <span className="underline hover:text-[#33291F]">policy and terms</span>
              </label>
            </div>

            {/* Full-width Rounded Button */}
            <button
              type="submit"
              disabled={loading}
              className="btn-marigold mt-2"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Social Icons Section */}
          <div className="pt-2 space-y-4">
            <div className="relative flex items-center justify-center">
              <div className="border-t border-[#EAE7DF] w-full"></div>
              <span className="bg-[#FFFBF7] px-3 text-xs text-[#8C7E72] shrink-0 font-medium">
                or continue with
              </span>
              <div className="border-t border-[#EAE7DF] w-full"></div>
            </div>

            {/* Row of 3 Outline Circular Social Icons */}
            <div className="flex justify-center items-center gap-4">
              {/* Facebook Outline */}
              <button
                type="button"
                className="w-10 h-10 rounded-full border border-[#E5DCD3] flex items-center justify-center hover:bg-[#F5F1EC] transition text-[#8C7E72] hover:text-[#33291F]"
                aria-label="Continue with Facebook"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </button>

              {/* Google Outline */}
              <button
                type="button"
                className="w-10 h-10 rounded-full border border-[#E5DCD3] flex items-center justify-center hover:bg-[#F5F1EC] transition text-[#8C7E72] hover:text-[#33291F]"
                aria-label="Continue with Google"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20.5c4.7 0 8.5-3.8 8.5-8.5 0-.7-.1-1.4-.2-2H12v3.5h4.8c-.5 1.5-1.8 2.7-3.4 3.1" />
                  <path d="M12 3.5c3.2 0 6 1.7 7.5 4.2" />
                  <path d="M4.5 9A8.5 8.5 0 0 0 12 20.5" />
                  <path d="M4.5 15A8.5 8.5 0 0 1 12 3.5" />
                </svg>
              </button>

              {/* Instagram Outline */}
              <button
                type="button"
                className="w-10 h-10 rounded-full border border-[#E5DCD3] flex items-center justify-center hover:bg-[#F5F1EC] transition text-[#8C7E72] hover:text-[#33291F]"
                aria-label="Continue with Instagram"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </button>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="pt-4 border-t border-[#EAE7DF] text-center space-y-2 text-xs text-[#8C7E72]">
            <p>
              Don't have an account?{' '}
              <Link to="/student/register" className="text-[#D9762F] font-semibold hover:underline">
                Sign up
              </Link>
            </p>

            <p className="pt-0.5">
              <Link to="/teacher/login" className="text-[#8C7E72] hover:text-[#33291F] transition">
                Are you a teacher? Sign in here
              </Link>
            </p>
          </div>

        </div>
      </div>
    </div>
  );
};

export default StudentLogin;

