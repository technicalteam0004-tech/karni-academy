import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { User, Lock, Phone, Hash, Eye, EyeOff, GraduationCap, AlertCircle } from 'lucide-react';

const StudentRegister = () => {
  const [formData, setFormData] = useState({
    name: '',
    rollNo: '',
    mobileNo: '',
    className: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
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

    try {
      setLoading(true);
      await registerStudent({
        name: formData.name,
        rollNo: formData.rollNo,
        mobileNo: formData.mobileNo,
        className: formData.className,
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
            <img
              src="/karniacademy.png"
              alt="Karni Academy"
              className="h-12 w-12 sm:h-14 sm:w-14 object-cover rounded-2xl border-2 border-white shadow-md"
            />
            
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

            {/* Input 4: Class Dropdown */}
            <div className="relative">
              <GraduationCap className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72] stroke-[1.5]" />
              <select
                name="className"
                value={formData.className || ''}
                onChange={handleChange}
                className="warm-input bg-transparent pr-8 cursor-pointer"
                required
              >
                <option value="" disabled>Select Class / Grade</option>
                <option value="Class 9">Class 9</option>
                <option value="Class 10">Class 10</option>
                <option value="Class 11">Class 11</option>
                <option value="Class 12">Class 12</option>
                <option value="Competitive Exam">Competitive Exam</option>
              </select>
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

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="btn-marigold mt-2"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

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

