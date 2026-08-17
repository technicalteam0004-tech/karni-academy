import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { User, Lock, Phone, Hash, AlertCircle } from 'lucide-react';

const StudentRegister = () => {
  const [formData, setFormData] = useState({
    name: '',
    rollNo: '',
    mobileNo: '',
    password: '',
    confirmPassword: '',
  });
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
      setError('Please fill in all fields.');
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
    <div className="min-h-screen bg-[#F4F2EC] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full calm-card p-8 sm:p-10 space-y-8">
        
        {/* Header Icon & Title */}
        <div className="text-center space-y-3">
          <div className="inline-flex justify-center items-center w-14 h-14 rounded-full bg-[#E4E7DD] text-[#6B8058] mb-1">
            <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3c-2 3-5 5-5 9a5 5 0 0 0 10 0c0-4-3-6-5-9z" />
              <path d="M12 21c-4.5 0-8-3.5-8-8 0-2.5 1.5-5 4-7" />
              <path d="M12 21c4.5 0 8-3.5 8-8 0-2.5-1.5-5-4-7" />
            </svg>
          </div>

          <h1 className="text-2xl sm:text-3xl font-medium text-[#2B2E27] tracking-tight">
            Create account
          </h1>
          <p className="text-sm text-[#7A7D73]">
            Student registration
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2.5 p-3.5 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs rounded-2xl">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Register Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="relative">
            <User className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Full name"
              className="pill-input"
              required
            />
          </div>

          <div className="relative">
            <Hash className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
            <input
              type="text"
              name="rollNo"
              value={formData.rollNo}
              onChange={handleChange}
              placeholder="Roll number"
              className="pill-input"
              required
            />
          </div>

          <div className="relative">
            <Phone className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
            <input
              type="tel"
              name="mobileNo"
              value={formData.mobileNo}
              onChange={handleChange}
              placeholder="Mobile number"
              className="pill-input"
              required
            />
          </div>

          <div className="relative">
            <Lock className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Password"
              className="pill-input"
              required
            />
          </div>

          <div className="relative">
            <Lock className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
            <input
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="Confirm password"
              className="pill-input"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-sage mt-3"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        {/* Footer Navigation Links */}
        <div className="pt-4 border-t border-[#EAE7DF] text-center text-sm text-[#7A7D73]">
          <p>
            Already have an account?{' '}
            <Link to="/student/login" className="text-[#6B8058] font-semibold hover:underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default StudentRegister;
