import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { Award, Medal, Trophy, Clock, Search, BookOpen } from 'lucide-react';

const Scoreboard = () => {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState('all');
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchQuizzes();
  }, []);

  useEffect(() => {
    fetchLeaderboard(selectedQuizId);
  }, [selectedQuizId]);

  const fetchQuizzes = async () => {
    try {
      const res = await api.get('/quiz/all');
      setQuizzes(res.data);
    } catch (err) {
      console.error('Failed to fetch quizzes:', err);
    }
  };

  const fetchLeaderboard = async (quizId) => {
    try {
      setLoading(true);
      const res = await api.get(`/submissions/leaderboard/${quizId}`);
      setLeaderboard(res.data);
    } catch (err) {
      console.error('Failed to fetch leaderboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds) => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const getRankBadge = (index) => {
    if (index === 0) return <Trophy className="w-5 h-5 text-amber-500 fill-amber-400" />;
    if (index === 1) return <Medal className="w-5 h-5 text-slate-400 fill-slate-300" />;
    if (index === 2) return <Medal className="w-5 h-5 text-amber-700 fill-amber-600" />;
    return <span className="font-bold text-xs text-[#8C7E72]">#{index + 1}</span>;
  };

  return (
    <div className="min-h-screen bg-[#FFF8F3] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6 pb-24">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-[#F5EBE1] shadow-sm">
          <div>
            <h1 className="font-rounded text-2xl font-bold text-[#33291F] flex items-center gap-2">
              <Award className="w-6 h-6 text-[#D9762F]" /> Quiz Leaderboard & Scoreboard
            </h1>
            <p className="text-xs text-[#8C7E72] mt-1">
              Top performing students ranked by quiz score and time taken.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <BookOpen className="w-4 h-4 text-[#8C7E72]" />
            <select
              value={selectedQuizId}
              onChange={(e) => setSelectedQuizId(e.target.value)}
              className="warm-input py-2 text-xs w-full sm:w-64"
            >
              <option value="all">All Quizzes Combined</option>
              {quizzes.map((q) => (
                <option key={q._id} value={q._id}>
                  {q.title} ({q.subject})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Leaderboard Table */}
        <div className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm overflow-hidden">
          {loading ? (
            <div className="text-center py-12 text-[#8C7E72]">Loading rankings...</div>
          ) : leaderboard.length === 0 ? (
            <div className="text-center py-12 text-[#8C7E72] text-sm">
              No submissions recorded for this selection yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#F5EBE1] text-[11px] font-bold text-[#8C7E72] uppercase tracking-wider">
                    <th className="pb-3 px-3">Rank</th>
                    <th className="pb-3 px-3">Student Name</th>
                    <th className="pb-3 px-3">Quiz Title</th>
                    <th className="pb-3 px-3">Score</th>
                    <th className="pb-3 px-3">Completion Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5EBE1] text-xs text-[#33291F]">
                  {leaderboard.map((sub, idx) => {
                    const isCurrentUser = user && (sub.studentId?._id === user.id || sub.studentId?.rollNo === user.rollNo);
                    return (
                      <tr
                        key={sub._id}
                        className={`transition ${
                          isCurrentUser ? 'bg-[#FFEFE4] font-bold' : 'hover:bg-[#FFF8F3]/50'
                        }`}
                      >
                        <td className="py-4 px-3 flex items-center gap-2">
                          {getRankBadge(idx)}
                        </td>
                        <td className="py-4 px-3 font-semibold">
                          <div className="flex items-center gap-2.5">
                            {sub.studentId?.profilePicUrl ? (
                              <img
                                src={sub.studentId.profilePicUrl}
                                alt=""
                                className="w-7 h-7 rounded-full object-cover border border-[#F5EBE1]"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-[#EBE5D8] text-[#33291F] font-bold flex items-center justify-center text-[10px]">
                                {(sub.studentId?.name || 'S')[0].toUpperCase()}
                              </div>
                            )}
                            <div>
                              <span>{sub.studentId?.name || 'Student'}</span>
                              <p className="text-[10px] text-[#8C7E72] font-normal">
                                Roll: {sub.studentId?.rollNo || 'N/A'} • {sub.studentId?.className || 'Class 10'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-3 text-[#8C7E72]">
                          {sub.quizId?.title || 'Quiz'}
                        </td>
                        <td className="py-4 px-3 font-bold text-[#D9762F]">
                          {sub.score} / {sub.totalMarks}
                        </td>
                        <td className="py-4 px-3 text-[#8C7E72] font-mono">
                          {formatTime(sub.timeTaken)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Scoreboard;
