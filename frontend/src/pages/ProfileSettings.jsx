import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ProfileImageModal from '../components/ProfileImageModal';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  User,
  ShieldCheck,
  Smartphone,
  Hash,
  Lock,
  CheckCircle2,
  AlertCircle,
  Save,
  KeyRound,
  LogOut,
  Camera,
} from 'lucide-react';

const ProfileSettings = () => {
  const { user, isTeacher, updateUser, logout } = useAuth();
  const navigate = useNavigate();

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

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg('Image size should be less than 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePicUrl(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');

    if (newPassword && newPassword !== confirmPassword) {
      setErrorMsg('New passwords do not match!');
      return;
    }

    if (newPassword && newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }

    setLoading(true);

    try {
      if (isTeacher) {
        const payload = {
          username: username.trim(),
          profilePicUrl: profilePicUrl,
        };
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
          profilePicUrl: profilePicUrl,
        };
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

  return (
    <div className="min-h-screen bg-[#FAF9F5] pb-24 text-[#2B2E27]">
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 pt-6">
        {/* Page Header */}
        <div className="mb-6 flex items-center justify-between bg-white p-5 rounded-2xl border border-[#E4E7DD] shadow-sm">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              className="w-14 h-14 rounded-2xl bg-[#D9762F] text-white flex items-center justify-center text-xl font-bold shadow-sm overflow-hidden relative group cursor-pointer focus:outline-none"
              title="Click to view & edit profile photo"
            >
              {profilePicUrl ? (
                <img src={profilePicUrl} alt="Avatar" className="w-full h-full object-cover group-hover:scale-105 transition duration-200" />
              ) : isTeacher ? (
                <ShieldCheck className="w-7 h-7" />
              ) : (
                <User className="w-7 h-7" />
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                <Camera className="w-5 h-5 text-white" />
              </div>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-[#2B2E27]">
                  {isTeacher ? user?.username : user?.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#EBE5D8] text-[#3B4D36]">
                  {isTeacher ? 'Teacher' : 'Student'}
                </span>
              </div>
              <p className="text-xs text-[#7A7D73] mt-0.5">
                {isTeacher
                  ? 'Manage your faculty credentials & profile settings'
                  : `Roll No: ${user?.rollNo || 'N/A'} • Manage your account details`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 py-2 px-4 rounded-xl bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7] hover:bg-[#F8D7D7] text-xs font-bold transition shadow-xs"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>

        {/* Notifications */}
        {successMsg && (
          <div className="mb-4 p-4 rounded-xl bg-[#F0F5EC] border border-[#6B8058]/30 text-[#3B4D36] flex items-center gap-3 text-sm font-medium animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-[#6B8058] shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-4 rounded-xl bg-[#FDF2F2] border border-[#9B3C3C]/30 text-[#9B3C3C] flex items-center gap-3 text-sm font-medium animate-fadeIn">
            <AlertCircle className="w-5 h-5 text-[#9B3C3C] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Settings Form */}
        <form onSubmit={handleUpdateProfile} className="space-y-6">
          {/* General Information Card */}
          <div className="bg-white p-6 rounded-2xl border border-[#E4E7DD] shadow-sm">
            <h2 className="text-sm font-bold text-[#7A7D73] uppercase tracking-wider mb-4 flex items-center gap-2">
              <User className="w-4 h-4 text-[#6B8058]" />
              Personal Information
            </h2>

            <div className="space-y-4">
              {/* Profile Picture Upload & Viewer Trigger */}
              <div>
                <label className="block text-xs font-semibold text-[#2B2E27] mb-1">
                  Profile Picture
                </label>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setIsProfileModalOpen(true)}
                    className="relative group cursor-pointer focus:outline-none"
                    title="Click to view & edit profile photo"
                  >
                    {profilePicUrl ? (
                      <img
                        src={profilePicUrl}
                        alt="Preview"
                        className="w-14 h-14 rounded-full object-cover border-2 border-[#E4E7DD] group-hover:opacity-80 transition"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-[#EBE5D8] text-[#33291F] font-bold flex items-center justify-center text-lg border-2 border-[#E4E7DD]">
                        {(name || username || 'K')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="absolute inset-0 rounded-full bg-black/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                      <Camera className="w-5 h-5 text-white" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsProfileModalOpen(true)}
                    className="px-4 py-2 rounded-xl bg-[#FFEFE4] text-[#D9762F] hover:bg-[#FAD7C0] text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    View / Edit / Remove Photo
                  </button>
                </div>
              </div>

              {!isTeacher ? (
                <>
                  {/* Student Name */}
                  <div>
                    <label className="block text-xs font-semibold text-[#2B2E27] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder="Enter full name"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E4E7DD] bg-[#FAF9F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#6B8058] transition"
                    />
                  </div>

                  {/* Roll Number (Read-Only) */}
                  <div>
                    <label className="block text-xs font-semibold text-[#2B2E27] mb-1 flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5 text-[#7A7D73]" />
                      Roll Number (Official ID)
                    </label>
                    <input
                      type="text"
                      value={user?.rollNo || ''}
                      disabled
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E4E7DD] bg-[#E4E7DD]/50 text-sm font-bold text-[#7A7D73] cursor-not-allowed"
                    />
                  </div>

                  {/* Student Mobile Number */}
                  <div>
                    <label className="block text-xs font-semibold text-[#2B2E27] mb-1 flex items-center gap-1">
                      <Smartphone className="w-3.5 h-3.5 text-[#7A7D73]" />
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={mobileNo}
                      onChange={(e) => setMobileNo(e.target.value)}
                      required
                      placeholder="Enter 10-digit mobile number"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E4E7DD] bg-[#FAF9F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#6B8058] transition"
                    />
                  </div>
                </>
              ) : (
                /* Teacher Username */
                <div>
                  <label className="block text-xs font-semibold text-[#2B2E27] mb-1">
                    Username / Display Name
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    placeholder="Enter teacher username"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E4E7DD] bg-[#FAF9F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#6B8058] transition"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Change Password Card */}
          <div className="bg-white p-6 rounded-2xl border border-[#E4E7DD] shadow-sm">
            <h2 className="text-sm font-bold text-[#7A7D73] uppercase tracking-wider mb-4 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#6B8058]" />
              Security & Password (Optional)
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#2B2E27] mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password to make changes"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E4E7DD] bg-[#FAF9F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#6B8058] transition"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#2B2E27] mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E4E7DD] bg-[#FAF9F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#6B8058] transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2B2E27] mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E4E7DD] bg-[#FAF9F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#6B8058] transition"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 rounded-full bg-[#6B8058] text-white font-semibold text-sm hover:bg-[#586B47] transition shadow-sm flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {loading ? 'Saving Changes...' : 'Save Profile Settings'}
            </button>
          </div>
        </form>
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
