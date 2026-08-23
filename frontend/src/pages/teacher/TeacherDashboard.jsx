import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import AchieverModal from '../../components/AchieverModal';
import {
  FileText,
  Users,
  Video,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  BarChart2,
  Clock,
  BookOpen,
  Search,
  AlertCircle,
  BarChart3,
  Eye,
  Trophy,
  Award,
  Star,
  Sparkles,
} from 'lucide-react';

const TeacherDashboard = () => {
  const [quizzes, setQuizzes] = useState([]);
  const [achievers, setAchievers] = useState([]);
  const [stats, setStats] = useState({
    totalStudents: 0,
    activeQuizzes: 0,
    totalVideos: 0,
    recentSubmissions: [],
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAchiever, setEditingAchiever] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [quizRes, statsRes, achieversRes] = await Promise.all([
        api.get('/quiz/all'),
        api.get('/teacher/dashboard-stats'),
        api.get('/achievers'),
      ]);
      setQuizzes(quizRes.data);
      setAchievers(achieversRes.data);
      setStats({
        totalStudents: statsRes.data.totalStudents || 0,
        activeQuizzes: statsRes.data.activeQuizzes || 0,
        totalVideos: statsRes.data.totalVideos || 0,
        recentSubmissions: statsRes.data.recentSubmissions || [],
      });
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePublish = async (quiz) => {
    try {
      const updated = await api.put(`/quiz/${quiz._id}`, {
        isPublished: !quiz.isPublished,
      });
      setQuizzes(quizzes.map((q) => (q._id === quiz._id ? { ...q, isPublished: updated.data.isPublished } : q)));
    } catch (err) {
      alert('Failed to toggle publish status.');
    }
  };

  const handleDeleteQuiz = async (id) => {
    if (!window.confirm('Are you sure you want to delete this quiz? All student submissions will also be deleted.')) {
      return;
    }
    try {
      await api.delete(`/quiz/${id}`);
      setQuizzes(quizzes.filter((q) => q._id !== id));
    } catch (err) {
      alert('Failed to delete quiz.');
    }
  };

  const handleDeleteAchiever = async (id) => {
    if (!window.confirm('Are you sure you want to delete this achiever record?')) return;
    try {
      await api.delete(`/achievers/${id}`);
      fetchData();
    } catch (err) {
      alert('Failed to delete achiever.');
    }
  };

  const filteredQuizzes = quizzes.filter((q) =>
    (q.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (q.subject || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#FFF8F3] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 pb-24 md:pb-12">
        
        {/* Header Title Section + Quick Actions */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="font-rounded text-2xl sm:text-3xl font-bold text-[#33291F]">
              Teacher Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-[#8C7E72] mt-0.5">
              Welcome back. Manage your quizzes, video lectures, and student winners.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setEditingAchiever(null);
                setIsModalOpen(true);
              }}
              className="px-4 py-3 text-xs font-bold rounded-2xl bg-white border border-[#F5EBE1] hover:border-[#D9762F] text-[#33291F] flex items-center gap-2 shadow-sm transition"
            >
              <Trophy className="w-4 h-4 text-[#D9762F]" />
              Add Achiever / Winner
            </button>

            <Link
              to="/teacher/quiz/create"
              className="btn-marigold py-3 px-5 text-xs font-semibold rounded-2xl flex items-center gap-2 shadow-md w-auto"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              Create New Quiz
            </Link>
          </div>
        </div>

        {/* Top Stat Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
          
          {/* Stat Card 1: Total Students */}
          <div className="bg-white rounded-3xl p-5 border border-[#F5EBE1] shadow-sm relative overflow-hidden space-y-2">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-[#E8F5E9] flex items-center justify-center text-[#2E7D32]">
                <Users className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-semibold text-[#8C7E72]">Total Students</span>
            </div>
            <div>
              <h3 className="text-2xl font-extrabold text-[#33291F]">{stats.totalStudents}</h3>
              <p className="text-[11px] font-semibold text-[#2E7D32] mt-0.5">Registered Students</p>
            </div>
          </div>

          {/* Stat Card 2: Active Quizzes */}
          <div className="bg-white rounded-3xl p-5 border border-[#F5EBE1] shadow-sm relative overflow-hidden space-y-2">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-[#FFEFE4] flex items-center justify-center text-[#D9762F]">
                <BookOpen className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-semibold text-[#8C7E72]">Active Quizzes</span>
            </div>
            <div>
              <h3 className="text-2xl font-extrabold text-[#33291F]">{stats.activeQuizzes}</h3>
              <p className="text-[11px] text-[#8C7E72] mt-0.5">Published Quizzes</p>
            </div>
          </div>

          {/* Stat Card 3: Active Videos */}
          <div className="bg-white rounded-3xl p-5 border border-[#F5EBE1] shadow-sm relative overflow-hidden space-y-2">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-[#FFF3E0] flex items-center justify-center text-[#E65100]">
                <Video className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-semibold text-[#8C7E72]">Active Videos</span>
            </div>
            <div>
              <h3 className="text-2xl font-extrabold text-[#33291F]">{stats.totalVideos}</h3>
              <p className="text-[11px] font-semibold text-[#D9762F] mt-0.5">Video Lectures</p>
            </div>
          </div>

          {/* Stat Card 4: Added Winners */}
          <div className="bg-white rounded-3xl p-5 border border-[#F5EBE1] shadow-sm relative overflow-hidden space-y-2">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-[#FFF8F3] flex items-center justify-center text-[#D9762F] border border-[#FFEFE4]">
                <Trophy className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-semibold text-[#8C7E72]">Top Achievers</span>
            </div>
            <div>
              <h3 className="text-2xl font-extrabold text-[#33291F]">{achievers.length}</h3>
              <p className="text-[11px] text-[#8C7E72] mt-0.5">Featured Winners</p>
            </div>
          </div>

        </div>

        {/* Achievers / Winners Management Section */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F5EBE1] shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#33291F] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#D9762F]" />
                Top Achievers & Winners Management
              </h2>
              <p className="text-xs text-[#8C7E72] mt-0.5">
                Manually add winners to highlight on student dashboards & leaderboards.
              </p>
            </div>

            <button
              onClick={() => {
                setEditingAchiever(null);
                setIsModalOpen(true);
              }}
              className="btn-marigold py-2.5 px-4 text-xs font-semibold rounded-2xl flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add Winner
            </button>
          </div>

          {achievers.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#8C7E72] bg-[#FFF8F3] rounded-2xl border border-dashed border-[#F5EBE1]">
              No winners manually added yet. Click "Add Winner" to celebrate outstanding students!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {achievers.map((ach) => (
                <div
                  key={ach._id}
                  className="p-4 rounded-2xl bg-[#FFF8F3] border border-[#F5EBE1] flex items-start justify-between gap-3 relative group"
                >
                  <div className="flex items-center gap-3">
                    {ach.profilePicUrl ? (
                      <img
                        src={ach.profilePicUrl}
                        alt=""
                        className="w-10 h-10 rounded-xl object-cover border border-[#F5EBE1]"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-[#FFEFE4] text-[#D9762F] font-bold flex items-center justify-center text-sm">
                        {(ach.name || 'A')[0].toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-[#33291F]">{ach.name}</span>
                        <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-[#FFEFE4] text-[#D9762F]">
                          {ach.title}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#8C7E72]">
                        {ach.quizOrEvent} • {ach.scoreOrBadge}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        setEditingAchiever(ach);
                        setIsModalOpen(true);
                      }}
                      className="p-1 text-[#8C7E72] hover:text-[#D9762F] transition"
                      title="Edit Winner"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteAchiever(ach._id)}
                      className="p-1 text-[#8C7E72] hover:text-red-600 transition"
                      title="Delete Winner"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quiz Management Card Table */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F5EBE1] shadow-sm space-y-6">
          
          {/* Table Header & Search */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h2 className="text-xl font-bold text-[#33291F] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#D9762F]" />
              Quiz Management
            </h2>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search quizzes..."
                className="warm-input py-2 pl-9 text-xs"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-[#8C7E72]">Loading quiz management table...</div>
          ) : quizzes.length === 0 ? (
            <div className="text-center py-12 text-[#8C7E72] text-sm">
              No quizzes created yet. Click "Create New Quiz" to add one!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#F5EBE1] text-[11px] font-bold text-[#8C7E72] uppercase tracking-wider">
                    <th className="pb-3">Quiz Title & Subject</th>
                    <th className="pb-3">Questions</th>
                    <th className="pb-3">Submissions</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5EBE1] text-xs text-[#33291F]">
                  {filteredQuizzes.map((quiz) => (
                    <tr key={quiz._id} className="hover:bg-[#FFF8F3]/50 transition">
                      <td className="py-4">
                        <p className="font-bold text-sm text-[#33291F]">{quiz.title}</p>
                        <p className="text-[11px] text-[#8C7E72]">{quiz.subject}</p>
                      </td>
                      <td className="py-4 text-[#8C7E72]">{quiz.questions?.length || 0} Qs</td>
                      <td className="py-4">
                        <Link
                          to={`/teacher/quiz/${quiz._id}/results`}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFEFE4] hover:bg-[#D9762F] text-[#D9762F] hover:text-white rounded-full font-bold text-xs transition"
                          title="Click to view all student submissions & scores for this quiz"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          {quiz.submissionCount || 0} Submissions
                        </Link>
                      </td>
                      <td className="py-4">
                        {quiz.isPublished ? (
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#E8F5E9] text-[#2E7D32]">
                            Active
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FFEFE4] text-[#D9762F]">
                            Draft
                          </span>
                        )}
                      </td>
                      <td className="py-4 text-right space-x-2">
                        <button
                          onClick={() => handleTogglePublish(quiz)}
                          className="text-xs font-semibold text-[#8C7E72] hover:text-[#33291F] px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
                        >
                          {quiz.isPublished ? 'Unpublish' : 'Publish'}
                        </button>
                        <Link
                          to={`/teacher/quiz/${quiz._id}/results`}
                          className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold bg-[#E2ECE0] text-[#3B5729] hover:bg-[#3B5729] hover:text-white rounded-lg transition"
                          title="View Student Submissions & Scores"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Submissions
                        </Link>
                        <Link to={`/teacher/quiz/${quiz._id}/edit`} className="p-1.5 text-[#8C7E72] hover:text-[#D9762F] inline-block" title="Edit Quiz">
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button onClick={() => handleDeleteQuiz(quiz._id)} className="p-1.5 text-[#8C7E72] hover:text-red-600 inline-block" title="Delete Quiz">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </main>

      {/* Achiever Modal */}
      <AchieverModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={fetchData}
        editingAchiever={editingAchiever}
      />
    </div>
  );
};

export default TeacherDashboard;
