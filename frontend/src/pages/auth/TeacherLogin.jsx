import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { User, Lock, AlertCircle } from 'lucide-react';

const TeacherLogin = () => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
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
            Teacher sign in
          </h1>
          <p className="text-sm text-[#7A7D73]">
            Faculty admin portal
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
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(''); }}
              placeholder="Username"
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

          {/* Subtle Seed Credentials Note */}
          <div className="p-3 bg-[#E4E7DD]/50 rounded-2xl text-xs text-[#7A7D73] text-center space-x-2">
            <span>Default: <code className="text-[#2B2E27] font-semibold">admin</code> / <code className="text-[#2B2E27] font-semibold">admin123</code></span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-sage mt-2"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        {/* Footer Navigation Link */}
        <div className="pt-4 border-t border-[#EAE7DF] text-center text-sm text-[#7A7D73]">
          <p>
            <Link to="/student/login" className="text-[#7A7D73] hover:text-[#2B2E27] transition">
              Are you a student? Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default TeacherLogin;
