import React, { useState, useEffect } from 'react';
import { X, Trophy, Sparkles, Upload, Image as ImageIcon } from 'lucide-react';
import api from '../services/api';

const AchieverModal = ({ isOpen, onClose, onSave, editingAchiever = null }) => {
  const [formData, setFormData] = useState({
    title: '1st Ranker', // Rank / Position
    name: '',            // Student Name
    quizOrEvent: '',     // Which Exam / Quiz
    scoreOrBadge: '',    // Score
    profilePicUrl: '',   // Uploaded Photo / Photo URL
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (editingAchiever) {
        setFormData({
          title: editingAchiever.title || '1st Ranker',
          name: editingAchiever.name || '',
          quizOrEvent: editingAchiever.quizOrEvent || '',
          scoreOrBadge: editingAchiever.scoreOrBadge || '',
          profilePicUrl: editingAchiever.profilePicUrl || '',
        });
      } else {
        setFormData({
          title: '1st Rank',
          name: '',
          quizOrEvent: '',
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

  // Convert uploaded image file to base64 string
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('File size exceeds 5MB. Please choose a smaller photo.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData((prev) => ({ ...prev, profilePicUrl: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      if (editingAchiever) {
        await api.put(`/achievers/${editingAchiever._id}`, formData);
      } else {
        await api.post('/achievers', formData);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-[#F5EBE1] space-y-5 relative overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#F5EBE1] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#FFEFE4] flex items-center justify-center text-[#D9762F]">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-rounded text-base font-bold text-[#33291F]">
                {editingAchiever ? 'Edit Winner' : 'Publish Top Achiever'}
              </h3>
              <p className="text-[11px] text-[#8C7E72]">
                Fill in the rank, student name, photo, exam & score.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#FFF8F3] hover:bg-[#F5EBE1] text-[#8C7E72] flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 5-Field Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          
          {/* 1. Rank */}
          <div>
            <label className="block font-bold text-[#33291F] mb-1">Rank *</label>
            <input
              type="text"
              name="title"
              required
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. 1st Rank, 2nd Rank, Gold Medalist"
              className="warm-input py-2 text-xs"
            />
          </div>

          {/* 2. Student Name */}
          <div>
            <label className="block font-bold text-[#33291F] mb-1">Student Name *</label>
            <input
              type="text"
              name="name"
              required
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Rahul Sharma"
              className="warm-input py-2 text-xs"
            />
          </div>

          {/* 3. Photo Upload / URL */}
          <div>
            <label className="block font-bold text-[#33291F] mb-1">Upload Photo</label>
            <div className="flex items-center gap-3">
              {formData.profilePicUrl ? (
                <img
                  src={formData.profilePicUrl}
                  alt="Preview"
                  className="w-12 h-12 rounded-2xl object-cover border border-[#F5EBE1]"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-[#FFF8F3] border border-dashed border-[#F5EBE1] flex items-center justify-center text-[#8C7E72]">
                  <ImageIcon className="w-5 h-5 text-[#8C7E72]" />
                </div>
              )}

              <div className="flex-1 space-y-1">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 bg-[#FFEFE4] hover:bg-[#D9762F] text-[#D9762F] hover:text-white font-bold rounded-xl text-xs transition">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                <p className="text-[10px] text-[#8C7E72]">JPG, PNG or WebP</p>
              </div>
            </div>
          </div>

          {/* 4. Which Exam */}
          <div>
            <label className="block font-bold text-[#33291F] mb-1">Which Exam / Quiz *</label>
            <input
              type="text"
              name="quizOrEvent"
              required
              value={formData.quizOrEvent}
              onChange={handleChange}
              placeholder="e.g. Science Chapter 1 Test"
              className="warm-input py-2 text-xs"
            />
          </div>

          {/* 5. Score */}
          <div>
            <label className="block font-bold text-[#33291F] mb-1">Score *</label>
            <input
              type="text"
              name="scoreOrBadge"
              required
              value={formData.scoreOrBadge}
              onChange={handleChange}
              placeholder="e.g. 98/100 or 100%"
              className="warm-input py-2 text-xs"
            />
          </div>

          {/* Submit Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#F5EBE1]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-2xl bg-[#F5F1EC] text-[#8C7E72] hover:text-[#33291F] font-semibold transition"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="btn-marigold py-2 px-5 rounded-2xl font-bold flex items-center gap-1.5 shadow-sm text-xs"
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
