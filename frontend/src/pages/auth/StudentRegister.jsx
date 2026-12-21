import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { warmUpServer } from '../../services/api';
import { User, Lock, Phone, CreditCard, Eye, EyeOff, AlertCircle } from 'lucide-react';

const StudentRegister = () => {
  useEffect(() => {
    warmUpServer();
  }, []);
  const [formData, setFormData] = useState({
    name: '',
    cardNo: '',
    mobileNo: '',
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

    if (!formData.name || !formData.cardNo || !formData.mobileNo || !formData.password || !formData.confirmPassword) {
      setError('Please fill in all required fields.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (formData.password.length < 10) {
      setError('Password must be at least 10 characters long.');
      return;
    }

    try {
      setLoading(true);
      await registerStudent({
        name: formData.name,
        cardNo: formData.cardNo,
        rollNo: formData.cardNo,
        mobileNo: formData.mobileNo,
        password: formData.password,
      });
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Card number may already exist.');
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
          Student Registration
        </h1>
        <p className="text-sm font-semibold text-[#7D7067] mt-1.5">
          Create your account at Karni Academy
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
        <form onSubmit={handleSubmit} className="space-y-3.5">
          
          {/* Field 1: Full Name */}
          <div>
            <label className="text-xs font-bold text-[#33291F] mb-1 block">
              Full Name
            </label>
            <div className="relative">
              <User className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Full Name"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                required
              />
            </div>
          </div>

          {/* Field 2: Card Number */}
          <div>
            <label className="text-xs font-bold text-[#33291F] mb-1 block">
              Card Number
            </label>
            <div className="relative">
              <CreditCard className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
              <input
                type="text"
                name="cardNo"
                value={formData.cardNo}
                onChange={handleChange}
                placeholder="e.g. CARD1024"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                required
              />
            </div>
          </div>

          {/* Field 3: Mobile Number */}
          <div>
            <label className="text-xs font-bold text-[#33291F] mb-1 block">
              Mobile Number
            </label>
            <div className="relative">
              <Phone className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
              <input
                type="tel"
                name="mobileNo"
                value={formData.mobileNo}
                onChange={handleChange}
                placeholder="10-digit mobile number"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                required
              />
            </div>
          </div>

          {/* Field 4: Password */}
          <div>
            <label className="text-xs font-bold text-[#33291F] mb-1 block">
              Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Min 10 characters"
                className="w-full pl-11 pr-11 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A09387] hover:text-[#33291F] transition focus:outline-none"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Field 5: Confirm Password */}
          <div>
            <label className="text-xs font-bold text-[#33291F] mb-1 block">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter password"
                className="w-full pl-11 pr-11 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                required
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-6 rounded-xl bg-[#7A1F1F] hover:bg-[#611616] text-white font-bold text-sm tracking-wide shadow-md transition-all duration-200 cursor-pointer disabled:opacity-50 mt-2"
          >
            {loading ? 'Creating account...' : 'Create Student Account'}
          </button>
        </form>
      </div>

      {/* Footer (Outside Card) */}
      <div className="text-center text-xs sm:text-sm text-[#7D7067] font-medium mt-6">
        Already registered?{' '}
        <Link to="/student/login" className="font-bold text-[#7A1F1F] hover:underline">
          Sign In
        </Link>
      </div>

    </div>
  );
};

export default StudentRegister;
