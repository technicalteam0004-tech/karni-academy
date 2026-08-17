import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { User, Lock, AlertCircle, Sparkles } from 'lucide-react';

const StudentLogin = () => {
  const [rollNo, setRollNo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { loginStudent } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!rollNo || !password) {
      setError('Please enter your roll number and password.');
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
    <div className="min-h-screen bg-[#F4F2EC] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full calm-card p-8 sm:p-10 space-y-8">
        
        {/* Header Icon & Title */}
        <div className="text-center space-y-3">
          <div className="inline-flex justify-center items-center w-14 h-14 rounded-full bg-[#E4E7DD] text-[#6B8058] mb-1">
            {/* Simple Line Lotus / Flower Icon */}
            <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3c-2 3-5 5-5 9a5 5 0 0 0 10 0c0-4-3-6-5-9z" />
              <path d="M12 21c-4.5 0-8-3.5-8-8 0-2.5 1.5-5 4-7" />
              <path d="M12 21c4.5 0 8-3.5 8-8 0-2.5-1.5-5-4-7" />
            </svg>
          </div>

          <h1 className="text-2xl sm:text-3xl font-medium text-[#2B2E27] tracking-tight">
            Welcome back
          </h1>
          <p className="text-sm text-[#7A7D73]">
            Student portal sign in
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2.5 p-3.5 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs rounded-2xl">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <User className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
            <input
              type="text"
              value={rollNo}
              onChange={(e) => { setRollNo(e.target.value); setError(''); }}
              placeholder="Roll number"
              className="pill-input"
              required
            />
          </div>

          <div className="relative">
            <Lock className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              placeholder="Password"
              className="pill-input"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-sage mt-2"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        {/* Footer Navigation Links */}
        <div className="pt-4 border-t border-[#EAE7DF] text-center space-y-3 text-sm text-[#7A7D73]">
          <p>
            Don't have an account?{' '}
            <Link to="/student/register" className="text-[#6B8058] font-semibold hover:underline underline-offset-4">
              Sign up
            </Link>
          </p>

          <p className="text-xs pt-1">
            <Link to="/teacher/login" className="text-[#7A7D73] hover:text-[#2B2E27] transition">
              Are you a teacher? Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default StudentLogin;
