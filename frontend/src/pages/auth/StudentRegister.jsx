import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { User, Lock, Phone, Hash, Eye, EyeOff, GraduationCap, AlertCircle } from 'lucide-react';

const StudentRegister = () => {
  const [formData, setFormData] = useState({
    name: '',
    rollNo: '',
    mobileNo: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { registerStudent } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.name || !formData.rollNo || !formData.mobileNo || !formData.password || !formData.confirmPassword) {
      setError('Please fill in all required fields.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (!acceptTerms) {
      setError('Please accept the policy and terms to register.');
      return;
    }

    try {
      setLoading(true);
      await registerStudent({
        name: formData.name,
        rollNo: formData.rollNo,
        mobileNo: formData.mobileNo,
        password: formData.password,
      });
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Roll number may already exist.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex items-center justify-center p-3 sm:p-6">
      {/* Mobile Frame Container */}
      <div className="max-w-[430px] w-full warm-auth-card overflow-hidden relative shadow-2xl border border-[#EAE7DF]/80">
        
        {/* TOP SECTION: Warm Gradient Curved/Wave Header */}
        <div className="relative bg-gradient-to-br from-[#E8935C] to-[#D9762F] pt-8 pb-14 px-6 text-center overflow-hidden">
          
          {/* Subtle signature detail */}
          <div className="absolute top-4 right-4 text-white/20 pointer-events-none">
            <GraduationCap className="w-16 h-16 stroke-[1.25]" />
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
          <div className="relative z-10 flex flex-col items-center justify-center space-y-2">
            <div className="bg-white/95 p-2 rounded-2xl shadow-md backdrop-blur-sm border border-white/40 inline-flex items-center justify-center">
              <img
                src="/karniacademy.png"
                alt="Karni Academy"
                className="h-10 w-auto object-contain"
              />
            </div>
            
            <div className="pt-0.5">
              <h1 className="font-rounded text-2xl sm:text-3xl font-semibold text-white tracking-wide drop-shadow-sm">
                JOIN ACADEMY
              </h1>
              <p className="text-xs font-medium text-amber-100/90 tracking-wide mt-0.5">
                Create Student Account
              </p>
            </div>
          </div>

          {/* Primary Foreground Wave */}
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
        <div className="bg-[#FFFBF7] px-6 sm:px-8 pb-8 pt-1 relative z-20 space-y-4">
          
          {error && (
            <div className="flex items-center gap-2.5 p-3 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs rounded-2xl">
              <AlertCircle className="w-4 h-4 flex-shrink-0 stroke-[1.5]" />
              <span>{error}</span>
            </div>
          )}

          {/* Register Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            
            {/* Input 1: Full Name */}
            <div className="relative">
              <User className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] stroke-[1.5]" />
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Full Name"
                className="warm-input"
                required
              />
            </div>

            {/* Input 2: Roll Number */}
            <div className="relative">
              <Hash className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] stroke-[1.5]" />
              <input
                type="text"
                name="rollNo"
                value={formData.rollNo}
                onChange={handleChange}
                placeholder="Roll Number / Student ID"
                className="warm-input"
                required
              />
            </div>

            {/* Input 3: Mobile Number */}
            <div className="relative">
              <Phone className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] stroke-[1.5]" />
              <input
                type="tel"
                name="mobileNo"
                value={formData.mobileNo}
                onChange={handleChange}
                placeholder="Mobile Number"
                className="warm-input"
                required
              />
            </div>

            {/* Input 4: Password */}
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] stroke-[1.5]" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Password (min 6 chars)"
                className="warm-input pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] hover:text-[#33291F] transition focus:outline-none"
              >
                {showPassword ? <EyeOff className="w-4 h-4 stroke-[1.5]" /> : <Eye className="w-4 h-4 stroke-[1.5]" />}
              </button>
            </div>

            {/* Input 5: Confirm Password */}
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] stroke-[1.5]" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Confirm Password"
                className="warm-input pr-10"
                required
              />
            </div>

            {/* Checkbox + Terms */}
            <div className="flex items-center gap-2.5 pt-0.5">
              <input
                type="checkbox"
                id="reg-terms"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="w-4 h-4 rounded border-[#D9D0C7] text-[#D9762F] focus:ring-[#E8935C] accent-[#D9762F] cursor-pointer"
              />
              <label htmlFor="reg-terms" className="text-xs text-[#8C7E72] cursor-pointer select-none">
                I accept the <span className="underline hover:text-[#33291F]">policy and terms</span>
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="btn-marigold mt-2"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          {/* Social Icons Section */}
          <div className="pt-1 space-y-3">
            <div className="relative flex items-center justify-center">
              <div className="border-t border-[#EAE7DF] w-full"></div>
              <span className="bg-[#FFFBF7] px-3 text-xs text-[#8C7E72] shrink-0 font-medium">
                or sign up with
              </span>
              <div className="border-t border-[#EAE7DF] w-full"></div>
            </div>

            <div className="flex justify-center items-center gap-4">
              <button
                type="button"
                className="w-10 h-10 rounded-full border border-[#E5DCD3] flex items-center justify-center hover:bg-[#F5F1EC] transition text-[#8C7E72] hover:text-[#33291F]"
                aria-label="Register with Facebook"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </button>

              <button
                type="button"
                className="w-10 h-10 rounded-full border border-[#E5DCD3] flex items-center justify-center hover:bg-[#F5F1EC] transition text-[#8C7E72] hover:text-[#33291F]"
                aria-label="Register with Google"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20.5c4.7 0 8.5-3.8 8.5-8.5 0-.7-.1-1.4-.2-2H12v3.5h4.8c-.5 1.5-1.8 2.7-3.4 3.1" />
                  <path d="M12 3.5c3.2 0 6 1.7 7.5 4.2" />
                  <path d="M4.5 9A8.5 8.5 0 0 0 12 20.5" />
                  <path d="M4.5 15A8.5 8.5 0 0 1 12 3.5" />
                </svg>
              </button>

              <button
                type="button"
                className="w-10 h-10 rounded-full border border-[#E5DCD3] flex items-center justify-center hover:bg-[#F5F1EC] transition text-[#8C7E72] hover:text-[#33291F]"
                aria-label="Register with Instagram"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </button>
            </div>
          </div>

          {/* Navigation Link */}
          <div className="pt-3 border-t border-[#EAE7DF] text-center text-xs text-[#8C7E72]">
            <p>
              Already have an account?{' '}
              <Link to="/student/login" className="text-[#D9762F] font-semibold hover:underline">
                Sign in
              </Link>
            </p>
          </div>

        </div>
      </div>
    </div>
  );
};

export default StudentRegister;

