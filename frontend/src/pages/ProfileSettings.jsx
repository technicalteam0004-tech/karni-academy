import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ProfileImageModal from '../components/ProfileImageModal';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  User,
  Smartphone,
  Hash,
  CheckCircle2,
  AlertCircle,
  Save,
  KeyRound,
  LogOut,
  Camera,
  ArrowLeft,
  LayoutGrid,
  FileText,
  Video,
  Trophy,
  GraduationCap,
  Users,
} from 'lucide-react';

const ProfileSettings = () => {
  const { user, isTeacher, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Direct logout action without any confirmation dialog
  const handleLogout = () => {
    logout();
    navigate(isTeacher ? '/teacher/login' : '/student/login');
  };

  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [mobileNo, setMobileNo] = useState(user?.mobileNo || '');
  const [profilePicUrl, setProfilePicUrl] = useState(user?.profilePicUrl || '');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setUsername(user.username || '');
      setMobileNo(user.mobileNo || '');
      setProfilePicUrl(user.profilePicUrl || '');
    }
  }, [user]);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');

    if (newPassword && newPassword !== confirmPassword) {
      setErrorMsg('New passwords do not match!');
      return;
    }

    if (newPassword && newPassword.length < 10) {
      setErrorMsg('New password must be at least 10 characters long.');
      return;
    }

    setLoading(true);

    try {
      if (isTeacher) {
        const payload = {
          username: username.trim(),
        };
        if (profilePicUrl === '' || profilePicUrl.startsWith('data:image/')) {
          payload.profilePicUrl = profilePicUrl;
        }
        if (newPassword) {
          payload.currentPassword = currentPassword;
          payload.newPassword = newPassword;
        }

        const response = await api.put('/teacher/profile', payload);
        updateUser(response.data.user);
        setSuccessMsg(response.data.message || 'Profile updated successfully!');
      } else {
        const payload = {
          name: name.trim(),
          mobileNo: mobileNo.trim(),
        };
        if (profilePicUrl === '' || profilePicUrl.startsWith('data:image/')) {
          payload.profilePicUrl = profilePicUrl;
        }
        if (newPassword) {
          payload.currentPassword = currentPassword;
          payload.newPassword = newPassword;
        }

        const response = await api.put('/student/profile', payload);
        updateUser(response.data.user);
        setSuccessMsg(response.data.message || 'Profile updated successfully!');
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || 'Failed to update profile. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const currentPath = location.pathname;

  // TEACHER PROFILE VIEW (With Left Sidebar Navigation Shell)
  if (isTeacher) {
    return (
      <div className="min-h-screen bg-[#FDF6F3] flex font-sans text-[#33291F]">
        
        {/* LEFT SIDEBAR NAVIGATION */}
        <aside className="hidden md:flex flex-col w-64 fixed left-0 top-0 bottom-0 bg-[#FAF5F2] border-r border-[#E8DCD5] z-40 p-5 justify-between">
          <div className="space-y-6">
            
            {/* Logo & Title */}
            <div className="space-y-4">
              <Link to="/teacher/dashboard" className="flex items-center gap-2.5">
                <img
                  src="/karniacademy.png"
                  alt="Karni Academy"
                  className="w-10 h-10 object-cover rounded-xl border border-[#F2E6DF] shadow-xs"
                />
                <div>
                  <span className="font-rounded font-extrabold text-lg leading-tight text-[#7A1F1F] tracking-tight block">
                    Karni Academy
                  </span>
                  <span className="text-[10px] font-bold text-[#7D7067] uppercase tracking-wider block">
                    Faculty Admin
                  </span>
                </div>
              </Link>

              {/* Teacher Profile Card Row */}
              <div className="p-3 bg-white rounded-2xl border border-[#F2E6DF] shadow-xs flex items-center gap-3">
                {user?.profilePicUrl ? (
                  <img
                    src={user.profilePicUrl}
                    alt="Profile Avatar"
                    className="w-10 h-10 rounded-full object-cover border-2 border-[#7A1F1F]/20 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                    {(user?.username || user?.name || 'T')[0].toUpperCase()}
                  </div>
                )}
                <div className="overflow-hidden">
                  <h4 className="font-extrabold text-xs text-[#33291F] truncate">
                    {user?.username || user?.name || 'Teacher Faculty'}
                  </h4>
                  <p className="text-[10px] font-semibold text-[#7D7067]">Role: Teacher</p>
                </div>
              </div>
            </div>

            {/* Vertical Navigation Links */}
            <nav className="space-y-1.5 pt-2">
              <Link
                to="/teacher/dashboard"
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                  currentPath === '/teacher/dashboard'
                    ? 'bg-[#7A1F1F] text-white shadow-xs'
                    : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                Teacher Portal
              </Link>

              <Link
                to="/teacher/students"
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                  currentPath === '/teacher/students'
                    ? 'bg-[#7A1F1F] text-white shadow-xs'
                    : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
              >
                <Users className="w-4 h-4" />
                Students
              </Link>

              <Link
                to="/teacher/quiz/create"
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                  currentPath.includes('/quiz')
                    ? 'bg-[#7A1F1F] text-white shadow-xs'
                    : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
              >
                <FileText className="w-4 h-4" />
                Quizzes
              </Link>

              <Link
                to="/teacher/videos"
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                  currentPath === '/teacher/videos'
                    ? 'bg-[#7A1F1F] text-white shadow-xs'
                    : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
              >
                <Video className="w-4 h-4" />
                Videos
              </Link>

              <Link
                to="/teacher/scoreboard"
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                  currentPath === '/teacher/scoreboard'
                    ? 'bg-[#7A1F1F] text-white shadow-xs'
                    : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
              >
                <Trophy className="w-4 h-4" />
                Leaderboard
              </Link>

              <Link
                to="/teacher/profile"
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                  currentPath === '/teacher/profile'
                    ? 'bg-[#7A1F1F] text-white shadow-xs'
                    : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
                }`}
              >
                <User className="w-4 h-4" />
                Profile Settings
              </Link>
            </nav>
          </div>

          {/* Sidebar Footer Logout */}
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Log out
          </button>
        </aside>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 md:ml-64 flex flex-col min-w-0">
          
          {/* TOP BAR */}
          <header className="bg-[#FDF6F3] border-b border-[#F2E6DF] px-4 sm:px-8 py-4 flex items-center justify-between sticky top-0 z-30">
            <div className="flex items-center gap-2.5">
              <User className="w-6 h-6 text-[#7A1F1F]" />
              <h1 className="font-rounded font-extrabold text-xl sm:text-2xl text-[#33291F]">
                Profile Settings
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="flex items-center gap-2 cursor-pointer group"
                title="View Photo"
              >
                <span className="hidden sm:block text-right text-xs font-extrabold text-[#33291F]">
                  {user?.username || 'Teacher Faculty'}
                </span>
                {user?.profilePicUrl ? (
                  <img
                    src={user.profilePicUrl}
                    alt="Profile"
                    className="w-9 h-9 rounded-full object-cover border-2 border-[#7A1F1F]/20 shadow-xs group-hover:scale-105 transition"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-extrabold text-xs shadow-xs group-hover:scale-105 transition">
                    {(user?.username || 'T')[0].toUpperCase()}
                  </div>
                )}
              </button>
            </div>
          </header>

          {/* MAIN BODY CONTAINER */}
          <main className="p-4 sm:p-8 max-w-2xl w-full mx-auto space-y-6 pb-24 md:pb-12">
            
            {/* Back Button */}
            <div>
              <button
                onClick={() => navigate('/teacher/dashboard')}
                className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer mb-2"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Dashboard
              </button>
            </div>

            {/* Profile Header Hero */}
            <div className="flex flex-col items-center text-center space-y-3 pt-2">
              <div
                className="relative group cursor-pointer"
                onClick={() => setIsProfileModalOpen(true)}
                title="Click to view, edit, or remove photo"
              >
                {profilePicUrl ? (
                  <img
                    src={profilePicUrl}
                    alt="Profile"
                    className="w-28 h-28 sm:w-32 sm:h-32 rounded-full object-cover border-4 border-white shadow-md group-hover:opacity-90 transition"
                  />
                ) : (
                  <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#7A1F1F] text-white font-extrabold flex items-center justify-center text-4xl border-4 border-white shadow-md group-hover:opacity-90 transition">
                    {(username || 'T')[0].toUpperCase()}
                  </div>
                )}

                <div className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center shadow-md border-2 border-white group-hover:scale-110 transition">
                  <Camera className="w-4 h-4" />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-center gap-2">
                  <h2 className="text-2xl font-extrabold text-[#33291F]">
                    {user?.username || 'Teacher Faculty'}
                  </h2>
                  <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider border border-[#F5E0D8]">
                    TEACHER
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#7D7067]">
                  Faculty Administrator
                </p>
              </div>
            </div>

            {/* Status Notifications */}
            {successMsg && (
              <div className="p-4 rounded-xl bg-[#E8F5E9] border border-[#C8E6C9] text-[#2E7D32] flex items-center gap-3 text-xs font-bold animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-4 rounded-xl bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] flex items-center gap-3 text-xs font-bold animate-fadeIn">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Profile Update Form */}
            <form onSubmit={handleUpdateProfile} className="space-y-6">
              
              {/* SECTION 1 — Personal Information */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#F2E6DF] shadow-xs space-y-4">
                <h3 className="text-xs font-extrabold text-[#33291F] uppercase tracking-wider flex items-center gap-2 border-b border-[#F2E6DF] pb-3">
                  <User className="w-4 h-4 text-[#7A1F1F]" />
                  Personal information
                </h3>

                <div className="pt-1">
                  <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                    Faculty Username / Display Name
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    placeholder="Enter teacher username"
                    className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                  />
                </div>
              </div>

              {/* SECTION 2 — Security & Password */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#F2E6DF] shadow-xs space-y-4">
                <h3 className="text-xs font-extrabold text-[#33291F] uppercase tracking-wider flex items-center gap-2 border-b border-[#F2E6DF] pb-3">
                  <KeyRound className="w-4 h-4 text-[#7A1F1F]" />
                  Security and password (Optional)
                </h3>

                <div className="space-y-4 pt-1">
                  <div>
                    <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                      Current Password
                    </label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password to save new password"
                      className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider">
                          New Password
                        </label>
                        <span className="text-[10px] text-[#A09387] font-semibold">Min. 6 characters</span>
                      </div>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#7A1F1F] hover:bg-[#611616] text-white font-extrabold text-xs shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {loading ? 'Saving Changes...' : 'Save Profile Changes'}
                  </button>
                </div>
              </div>
            </form>

            {/* SECTION 3 — Logout Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-3.5 px-6 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm tracking-wide shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-5 h-5" /> Log out
              </button>
            </div>
          </main>
        </div>

        {/* Profile Image Modal */}
        <ProfileImageModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
        />
      </div>
    );
  }

  // STUDENT PROFILE VIEW
  return (
    <div className="min-h-screen bg-[#FDF6F3] pb-24 text-[#33291F] font-sans">
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 pt-6 space-y-6">
        
        {/* Back Link */}
        <div>
          <button
            onClick={() => navigate('/student/dashboard')}
            className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer mb-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
        </div>

        {/* Top Center Profile Hero */}
        <div className="flex flex-col items-center text-center space-y-3 pt-2">
          <div
            className="relative group cursor-pointer"
            onClick={() => setIsProfileModalOpen(true)}
            title="Click to view, edit, or remove photo"
          >
            {profilePicUrl ? (
              <img
                src={profilePicUrl}
                alt="Profile"
                className="w-28 h-28 sm:w-32 sm:h-32 rounded-full object-cover border-4 border-white shadow-md group-hover:opacity-90 transition"
              />
            ) : (
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#7A1F1F] text-white font-extrabold flex items-center justify-center text-4xl border-4 border-white shadow-md group-hover:opacity-90 transition">
                {(name || 'S')[0].toUpperCase()}
              </div>
            )}

            <div className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center shadow-md border-2 border-white group-hover:scale-110 transition">
              <Camera className="w-4 h-4" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-2xl font-extrabold text-[#33291F]">
                {user?.name}
              </h1>
              <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider border border-[#F5E0D8]">
                STUDENT
              </span>
            </div>
            <p className="text-xs font-semibold text-[#7D7067]">
              Card Number: {user?.cardNo || user?.rollNo || 'N/A'}
            </p>
          </div>
        </div>

        {/* Status Notifications */}
        {successMsg && (
          <div className="p-4 rounded-xl bg-[#E8F5E9] border border-[#C8E6C9] text-[#2E7D32] flex items-center gap-3 text-xs font-bold animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 rounded-xl bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] flex items-center gap-3 text-xs font-bold animate-fadeIn">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Profile Update Form */}
        <form onSubmit={handleUpdateProfile} className="space-y-6">
          
          {/* SECTION 1 — Personal Information */}
          <div className="bg-white p-6 rounded-2xl border border-[#F2E6DF] shadow-sm space-y-4">
            <h2 className="text-xs font-extrabold text-[#33291F] uppercase tracking-wider flex items-center gap-2 border-b border-[#F2E6DF] pb-3">
              <User className="w-4 h-4 text-[#7A1F1F]" />
              Personal information
            </h2>

            <div className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-bold text-[#33291F] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Enter full name"
                  className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#33291F] mb-1.5 flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5 text-[#A09387]" />
                  Card Number (Official ID)
                </label>
                <input
                  type="text"
                  value={user?.cardNo || user?.rollNo || ''}
                  disabled
                  className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#F5F1EC] text-sm font-extrabold text-[#8C7E72] cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#33291F] mb-1.5 flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5 text-[#A09387]" />
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={mobileNo}
                  onChange={(e) => setMobileNo(e.target.value)}
                  required
                  placeholder="Enter 10-digit mobile number"
                  className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2 — Security & Password (Optional) */}
          <div className="bg-white p-6 rounded-2xl border border-[#F2E6DF] shadow-sm space-y-4">
            <h2 className="text-xs font-extrabold text-[#33291F] uppercase tracking-wider flex items-center gap-2 border-b border-[#F2E6DF] pb-3">
              <KeyRound className="w-4 h-4 text-[#7A1F1F]" />
              Security and password (Optional)
            </h2>

            <div className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-bold text-[#33291F] mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password to save new password"
                  className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-[#33291F]">
                      New Password
                    </label>
                    <span className="text-[10px] text-[#A09387] font-medium">Min. 6 characters</span>
                  </div>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#33291F] mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#7A1F1F] hover:bg-[#611616] text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {loading ? 'Saving Changes...' : 'Save Profile Changes'}
              </button>
            </div>
          </div>
        </form>

        {/* SECTION 3 — Logout Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-3.5 px-6 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm tracking-wide shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-5 h-5" /> Log out
          </button>
        </div>
      </main>

      {/* Full Page Profile Picture Overlay Modal */}
      <ProfileImageModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </div>
  );
};

export default ProfileSettings;
