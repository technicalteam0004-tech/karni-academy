import React, { useState, useEffect } from 'react';
import { X, Trophy, Sparkles, Upload, Image as ImageIcon } from 'lucide-react';
import api from '../services/api';
import { compressImageFile } from '../utils/imageCompress';

const AchieverModal = ({ isOpen, onClose, onSave, editingAchiever = null }) => {
  const [formData, setFormData] = useState({
    title: '',           // Rank / Position (optional)
    name: '',            // Student Name
    quizOrEvent: '',     // Which Exam / Quiz
    passingYear: '',     // Passing Year
    scoreOrBadge: '',    // Score (optional)
    profilePicUrl: '',   // Uploaded Photo / Photo URL
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (editingAchiever) {
        setFormData({
          title: editingAchiever.title || '',
          name: editingAchiever.name || '',
          quizOrEvent: editingAchiever.quizOrEvent || '',
          passingYear: editingAchiever.passingYear || '',
          scoreOrBadge: editingAchiever.scoreOrBadge || '',
          profilePicUrl: editingAchiever.profilePicUrl || '',
        });
      } else {
        setFormData({
          title: '',
          name: '',
          quizOrEvent: '',
          passingYear: '',
          scoreOrBadge: '',
          profilePicUrl: '',
        });
      }
    }
  }, [isOpen, editingAchiever]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Verify magic bytes, compress and convert uploaded image file to lightweight base64 string
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;

    try {
      const compressed = await compressImageFile(file, { maxSize: 480, quality: 0.82 });
      setFormData((prev) => ({ ...prev, profilePicUrl: compressed }));
    } catch (err) {
      alert(err.message || 'Invalid image file.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const payload = {
        title: (formData.title || '').trim(),
        name: (formData.name || '').trim(),
        quizOrEvent: (formData.quizOrEvent || '').trim(),
        passingYear: formData.passingYear || '',
        scoreOrBadge: (formData.scoreOrBadge || '').trim(),
      };
      if (formData.profilePicUrl === '' || (formData.profilePicUrl || '').startsWith('data:image/')) {
        payload.profilePicUrl = formData.profilePicUrl;
      }
      if (editingAchiever) {
        await api.put(`/achievers/${editingAchiever._id}`, payload);
      } else {
        await api.post('/achievers', payload);
      }
      onSave();
      onClose();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Failed to save achiever details.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fadeIn font-sans">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-[#F2E6DF] space-y-5 relative overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#F2E6DF] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FDF4F0] border border-[#F5E0D8] flex items-center justify-center text-[#7A1F1F]">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-rounded text-base font-extrabold text-[#33291F]">
                {editingAchiever ? 'Edit Winner' : 'Publish Top Achiever'}
              </h3>
              <p className="text-[11px] text-[#7D7067] font-medium mt-0.5">
                Fill in student name, photo, exam & optional rank/score.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#FFFBF8] hover:bg-[#FDF4F0] text-[#7D7067] flex items-center justify-center transition cursor-pointer border border-[#F2E6DF]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 5-Field Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          
          {/* 1. Rank (Optional) */}
          <div>
            <label className="block font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">Rank</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. 1st Rank, 2nd Rank, Gold Medalist"
              className="w-full px-4 py-2.5 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-xs font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
            />
          </div>

          {/* 2. Student Name */}
          <div>
            <label className="block font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">Student Name *</label>
            <input
              type="text"
              name="name"
              required
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Rahul Sharma"
              className="w-full px-4 py-2.5 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-xs font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
            />
          </div>

          {/* 3. Photo Upload / URL */}
          <div>
            <label className="block font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">Upload Photo</label>
            <div className="flex items-center gap-3">
              {formData.profilePicUrl ? (
                <img
                  src={formData.profilePicUrl}
                  alt="Preview"
                  className="w-12 h-12 rounded-2xl object-cover border border-[#F2E6DF]"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-[#FFFBF8] border border-dashed border-[#E8DCD5] flex items-center justify-center text-[#7D7067]">
                  <ImageIcon className="w-5 h-5 text-[#A09387]" />
                </div>
              )}

              <div className="flex-1 space-y-1">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FDF4F0] border border-[#F5E0D8] text-[#7A1F1F] hover:bg-[#7A1F1F] hover:text-white font-extrabold rounded-xl text-xs transition shadow-xs">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                <p className="text-[10px] text-[#7D7067] font-medium">JPG, PNG or WebP</p>
              </div>
            </div>
          </div>

          {/* 4. Which Exam & Passing Year */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">Which Exam / Quiz *</label>
              <input
                type="text"
                name="quizOrEvent"
                required
                value={formData.quizOrEvent}
                onChange={handleChange}
                placeholder="e.g. Railway RRB GD"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-xs font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
              />
            </div>
            <div>
              <label className="block font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">Passing Year</label>
              <input
                type="text"
                name="passingYear"
                value={formData.passingYear}
                onChange={handleChange}
                placeholder="e.g. 2024"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-xs font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
              />
            </div>
          </div>

          {/* 5. Score (Optional) */}
          <div>
            <label className="block font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">Score</label>
            <input
              type="text"
              name="scoreOrBadge"
              value={formData.scoreOrBadge}
              onChange={handleChange}
              placeholder="e.g. 98/100 or 100%"
              className="w-full px-4 py-2.5 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-xs font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
            />
          </div>

          {/* Submit Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#F2E6DF]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E8DCD5] bg-white text-[#7D7067] hover:text-[#33291F] font-bold text-xs transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-2.5 px-6 rounded-xl font-extrabold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {loading ? 'Publishing...' : editingAchiever ? 'Update Winner' : 'Publish Achiever'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AchieverModal;
