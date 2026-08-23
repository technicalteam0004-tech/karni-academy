import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { X, Camera, Trash2, Loader2, Check } from 'lucide-react';

const ProfileImageModal = ({ isOpen, onClose }) => {
  const { user, isTeacher, updateUser } = useAuth();
  const fileInputRef = useRef(null);
  
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  if (!isOpen || !user) return null;

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback({ type: '', message: '' });
    }, 3000);
  };

  const handleSaveProfilePic = async (newPicUrl) => {
    try {
      setLoading(true);
      const endpoint = isTeacher ? '/teacher/profile' : '/student/profile';
      const payload = isTeacher
        ? { username: user.username, profilePicUrl: newPicUrl }
        : { name: user.name, mobileNo: user.mobileNo, profilePicUrl: newPicUrl };

      const res = await api.put(endpoint, payload);
      updateUser(res.data.user);
      showFeedback('success', newPicUrl ? 'Profile photo updated!' : 'Profile photo removed!');
    } catch (err) {
      console.error('Failed to update profile photo:', err);
      showFeedback('error', err.response?.data?.message || 'Failed to update photo');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showFeedback('error', 'Image size must be less than 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      handleSaveProfilePic(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    if (!user.profilePicUrl) {
      showFeedback('error', 'No profile photo to remove');
      return;
    }
    if (window.confirm('Are you sure you want to remove your profile photo?')) {
      handleSaveProfilePic('');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-4 bg-black/75 backdrop-blur-md transition-all duration-300 animate-fadeIn">
      {/* Invisible backdrop click to close */}
      <div className="absolute inset-0" onClick={onClose}></div>

      {/* Floating Close Button in Top Right */}
      <button
        onClick={onClose}
        className="fixed top-6 right-6 z-20 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition shadow-lg cursor-pointer"
        title="Close"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Main Image Container (No dark box behind image) */}
      <div className="relative z-10 flex flex-col items-center space-y-6 max-w-sm sm:max-w-md w-full">
        
        {/* Toast Feedback Popup */}
        {feedback.message && (
          <div
            className={`py-2 px-5 rounded-full text-xs font-bold flex items-center gap-2 shadow-lg animate-fadeIn ${
              feedback.type === 'success'
                ? 'bg-emerald-500 text-white'
                : 'bg-rose-500 text-white'
            }`}
          >
            {feedback.type === 'success' && <Check className="w-4 h-4" />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Profile Image with Thin Shiny White Border */}
        <div className="relative group">
          <div className="w-72 h-72 sm:w-80 sm:h-80 rounded-3xl overflow-hidden border-2 border-white/90 shadow-[0_0_30px_rgba(255,255,255,0.3)] bg-stone-900 flex items-center justify-center">
            {user.profilePicUrl ? (
              <img
                src={user.profilePicUrl}
                alt="Profile View"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#D9762F] to-[#B35616] flex items-center justify-center text-white text-8xl font-bold font-rounded">
                {(user.name || user.username || 'K')[0].toUpperCase()}
              </div>
            )}
          </div>

          {loading && (
            <div className="absolute inset-0 bg-black/50 rounded-3xl backdrop-blur-xs flex items-center justify-center">
              <Loader2 className="w-10 h-10 text-white animate-spin" />
            </div>
          )}
        </div>

        {/* Hidden File Input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/*"
          className="hidden"
        />

        {/* Two Action Buttons directly under the image */}
        <div className="flex items-center justify-center gap-4 w-full max-w-xs pt-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="flex-1 py-3 px-5 rounded-2xl bg-[#D9762F] hover:bg-[#C2621C] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xl transition transform active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            Edit Profile
          </button>

          <button
            type="button"
            onClick={handleRemovePhoto}
            disabled={loading || !user.profilePicUrl}
            className="flex-1 py-3 px-5 rounded-2xl bg-rose-600/30 hover:bg-rose-600/50 text-white border border-rose-400/50 font-bold text-xs flex items-center justify-center gap-2 shadow-xl transition transform active:scale-95 disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-rose-300" />
            Remove
          </button>
        </div>

      </div>
    </div>
  );
};

export default ProfileImageModal;
