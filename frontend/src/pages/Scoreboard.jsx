import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Navbar from '../components/Navbar';
import AchieverModal from '../components/AchieverModal';
import { useAuth } from '../context/AuthContext';
import { Award, Trophy, Plus, Trash2, Edit, Sparkles, Star } from 'lucide-react';

const Scoreboard = () => {
  const { user } = useAuth();
  const [achievers, setAchievers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAchiever, setEditingAchiever] = useState(null);

  useEffect(() => {
    fetchAchievers();
  }, []);

  const fetchAchievers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/achievers');
      setAchievers(res.data || []);
    } catch (err) {
      console.error('Failed to fetch achievers:', err);
      setAchievers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAchiever = async (id) => {
    if (!window.confirm('Are you sure you want to remove this winner/achiever entry?')) return;
    try {
      await api.delete(`/achievers/${id}`);
      fetchAchievers();
    } catch (err) {
      alert('Failed to delete achiever');
    }
  };

  const isTeacher = user?.role === 'teacher';

  return (
    <div className="min-h-screen bg-[#FFF8F3] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8 pb-24">
        
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-[#F5EBE1] shadow-sm">
          <div>
            <h1 className="font-rounded text-2xl font-bold text-[#33291F] flex items-center gap-2">
              <Award className="w-6 h-6 text-[#D9762F]" /> Hall of Winners & Achievers
            </h1>
            <p className="text-xs text-[#8C7E72] mt-1">
              Honoring top star achievers and competition winners manually recognized by teachers.
            </p>
          </div>

          {isTeacher && (
            <button
              onClick={() => {
                setEditingAchiever(null);
                setIsModalOpen(true);
              }}
              className="btn-marigold py-2.5 px-4 text-xs font-semibold rounded-2xl flex items-center gap-2 shadow-sm shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              Add Winner / Achiever
            </button>
          )}
        </div>

        {/* Featured Top Achievers & Winners Section */}
        {loading ? (
          <div className="bg-white rounded-3xl p-12 border border-[#F5EBE1] shadow-sm text-center text-[#8C7E72]">
            Loading winners...
          </div>
        ) : achievers.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-[#F5EBE1] shadow-sm text-center space-y-3">
            <Trophy className="w-12 h-12 text-[#D9762F]/40 mx-auto" />
            <h3 className="text-base font-bold text-[#33291F]">No Achievers Added Yet</h3>
            <p className="text-xs text-[#8C7E72] max-w-sm mx-auto">
              {isTeacher
                ? 'Click the button above to add top performing students as official winners and achievers.'
                : 'Your teachers have not added any winners or achievers yet. Check back soon!'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#33291F] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#D9762F] fill-[#D9762F]/20" />
                Featured Winners & Star Achievers
              </h2>
              <span className="text-xs font-semibold text-[#8C7E72] bg-[#FFEFE4] px-3 py-1 rounded-full text-[#D9762F]">
                Recognized by Teachers
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
              {achievers.map((ach) => (
                <div
                  key={ach._id}
                  className="bg-white rounded-3xl p-5 border border-[#F5EBE1] shadow-sm relative overflow-hidden flex flex-col justify-between space-y-4 hover:shadow-md transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        {ach.profilePicUrl ? (
                          <img
                            src={ach.profilePicUrl}
                            alt=""
                            className="w-12 h-12 rounded-2xl object-cover border-2 border-[#FFEFE4]"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-[#FFEFE4] text-[#D9762F] font-bold flex items-center justify-center text-lg border border-[#F5EBE1]">
                            {(ach.name || 'A')[0].toUpperCase()}
                          </div>
                        )}
                        <div>
                          <h3 className="font-bold text-sm text-[#33291F]">{ach.name}</h3>
                          <p className="text-[11px] text-[#8C7E72] flex items-center gap-1 font-semibold text-[#D9762F]">
                            <Sparkles className="w-3 h-3" /> {ach.quizOrEvent}
                          </p>
                        </div>
                      </div>

                      <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-[#FFF3E0] text-[#E65100] border border-[#FFE0B2] flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                        {ach.title}
                      </span>
                    </div>

                    <div className="bg-[#FFF8F3] p-3 rounded-2xl border border-[#F5EBE1] flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#8C7E72]">Score / Badge</span>
                      <span className="text-xs font-extrabold text-[#2E7D32]">{ach.scoreOrBadge}</span>
                    </div>
                  </div>

                  {isTeacher && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F5EBE1]">
                      <button
                        onClick={() => {
                          setEditingAchiever(ach);
                          setIsModalOpen(true);
                        }}
                        className="p-1.5 text-[#8C7E72] hover:text-[#D9762F] transition"
                        title="Edit Winner"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteAchiever(ach._id)}
                        className="p-1.5 text-[#8C7E72] hover:text-red-600 transition"
                        title="Delete Winner"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Achiever Edit/Create Modal */}
      <AchieverModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={() => fetchAchievers()}
        editingAchiever={editingAchiever}
      />
    </div>
  );
};

export default Scoreboard;
