import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Navbar from '../components/Navbar';
import AchieverModal from '../components/AchieverModal';
import { useAuth } from '../context/AuthContext';
import { Trophy, Plus, Trash2, Edit, Star } from 'lucide-react';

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

  // Only show students who actually qualify with a rank or score
  const rankedAchievers = achievers.filter((ach) => ach.name && (ach.title || ach.scoreOrBadge));

  // Helper for rank pill badge and left border styling
  const getRankStyle = (title = '', index = 0) => {
    const t = (title || '').toLowerCase();
    if (t.includes('1st') || index === 0) {
      return {
        cardBg: 'bg-white border-l-4 border-l-[#F5B027] border-[#F2E6DF]',
        badgeBg: 'bg-[#FFF8EE] text-[#D97706] border border-[#FDE68A]',
        label: title || '1st Rank',
      };
    }
    if (t.includes('2nd') || index === 1) {
      return {
        cardBg: 'bg-white border-l-4 border-l-[#94A3B8] border-[#F2E6DF]',
        badgeBg: 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]',
        label: title || '2nd Rank',
      };
    }
    if (t.includes('3rd') || index === 2) {
      return {
        cardBg: 'bg-white border-l-4 border-l-[#D97706] border-[#F2E6DF]',
        badgeBg: 'bg-[#FFEDD5] text-[#C2410C] border border-[#FDBA74]',
        label: title || '3rd Rank',
      };
    }
    return {
      cardBg: 'bg-white border-[#F2E6DF]',
      badgeBg: 'bg-[#F5F1EC] text-[#7D7067] border border-[#EAE5DF]',
      label: title || `Rank #${index + 1}`,
    };
  };

  return (
    <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 pb-24 md:pb-12">
        
        {/* Header Section: Title & Add Button only */}
        <div className="flex items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-7 h-7 text-[#F5B027]" />
            <h1 className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#33291F]">
              Leaderboard
            </h1>
          </div>

          {isTeacher && (
            <button
              onClick={() => {
                setEditingAchiever(null);
                setIsModalOpen(true);
              }}
              className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-4 py-2.5 text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              Add Winner
            </button>
          )}
        </div>

        {/* Ranked Student List */}
        {loading ? (
          <div className="bg-white rounded-3xl p-12 border border-[#F2E6DF] shadow-sm text-center text-[#7D7067]">
            Loading leaderboard...
          </div>
        ) : rankedAchievers.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-[#F2E6DF] shadow-sm text-center space-y-3 my-4">
            <Trophy className="w-12 h-12 text-[#F5B027]/50 mx-auto" />
            <h3 className="text-base font-extrabold text-[#33291F]">No rankings yet</h3>
            <p className="text-xs text-[#7D7067] max-w-sm mx-auto">
              {isTeacher
                ? 'Click the button above to add ranked students to the leaderboard.'
                : 'Rankings have not been posted by your teachers yet.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {rankedAchievers.map((ach, index) => {
              const rankStyle = getRankStyle(ach.title, index);
              return (
                <div
                  key={ach._id}
                  className={`rounded-2xl p-5 border shadow-sm relative overflow-hidden flex flex-col space-y-3 hover:shadow-md transition ${rankStyle.cardBg}`}
                >
                  {/* Top Row: Avatar & Name on left, Rank Badge on right */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      {ach.profilePicUrl ? (
                        <img
                          src={ach.profilePicUrl}
                          alt={ach.name}
                          className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-[#FDF4F0] text-[#7A1F1F] font-extrabold flex items-center justify-center text-base border border-[#F2E6DF] shadow-xs shrink-0">
                          {(ach.name || 'S')[0].toUpperCase()}
                        </div>
                      )}

                      <div>
                        <h3 className="font-extrabold text-sm text-[#33291F]">{ach.name}</h3>
                        <p className="text-xs text-[#7D7067] font-medium mt-0.5">
                          {ach.quizOrEvent || 'Quiz Achiever'}
                        </p>
                      </div>
                    </div>

                    {/* Rank Badge */}
                    <span className={`px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5 ${rankStyle.badgeBg} shrink-0`}>
                      <Star className="w-3.5 h-3.5 fill-current" />
                      {rankStyle.label}
                    </span>
                  </div>

                  {/* Bottom Row: Score on right with light gray label */}
                  <div className="bg-[#FFFBF8] px-4 py-2.5 rounded-xl border border-[#F2E6DF] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#7D7067]">Score</span>
                    <span className="text-sm font-extrabold text-[#2E7D32]">{ach.scoreOrBadge}</span>
                  </div>

                  {/* Teacher Action Controls if Teacher */}
                  {isTeacher && (
                    <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#F2E6DF]">
                      <button
                        onClick={() => {
                          setEditingAchiever(ach);
                          setIsModalOpen(true);
                        }}
                        className="p-1 text-[#7D7067] hover:text-[#7A1F1F] transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        title="Edit Winner"
                      >
                        <Edit className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => handleDeleteAchiever(ach._id)}
                        className="p-1 text-[#7D7067] hover:text-red-600 transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        title="Delete Winner"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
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
