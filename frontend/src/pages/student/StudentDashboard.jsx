import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import { useAuth } from '../../context/AuthContext';
import {
  BookOpen,
  CheckCircle2,
  Video as VideoIcon,
  Play,
  ArrowRight,
  GraduationCap,
  Sparkles,
  Eye,
  Microscope,
  Calculator,
  Atom,
  Trophy,
  Star,
  Award,
} from 'lucide-react';

const StudentDashboard = () => {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState([]);
  const [videos, setVideos] = useState([]);
  const [achievers, setAchievers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [quizRes, videoRes] = await Promise.all([
        api.get('/quiz/all'),
        api.get('/video/all'),
      ]);
      setQuizzes(quizRes.data || []);
      setVideos(videoRes.data || []);

      // Fetch achievers separately so 404/errors don't block quizzes and videos
      try {
        const achieversRes = await api.get('/achievers');
        setAchievers(achieversRes.data || []);
      } catch (achErr) {
        console.warn('Achievers endpoint non-critical error:', achErr.message);
        setAchievers([]);
      }
    } catch (err) {
      console.error('Error fetching student dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const completedQuizzes = quizzes.filter((q) => q.hasSubmitted);
  const availableQuizzes = quizzes.filter((q) => !q.hasSubmitted);

  // Helper icon by subject
  const getSubjectIcon = (subject = '') => {
    const s = subject.toLowerCase();
    if (s.includes('math')) return <Calculator className="w-5 h-5 text-[#D9762F]" />;
    if (s.includes('physic')) return <Atom className="w-5 h-5 text-[#D9762F]" />;
    return <Microscope className="w-5 h-5 text-[#D9762F]" />;
  };

  return (
    <div className="min-h-screen bg-[#FFF8F3] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 pb-24 md:pb-12">
        
        {/* Welcome Hero Banner Card */}
        <div className="bg-[#FFEFE4] border border-[#FAD7C0] rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center relative overflow-hidden shadow-sm">
          <div className="space-y-2 relative z-10 max-w-2xl">
            <h1 className="font-rounded text-2xl sm:text-3xl font-bold text-[#33291F]">
              Welcome back, {user?.name || 'Student'}!
            </h1>
            <p className="text-sm text-[#7D6E63] leading-relaxed">
              Attempt published quizzes, check top winners, and view video lectures shared by your teacher.
            </p>
          </div>

          {/* Watermark Graduation Cap Illustration */}
          <div className="absolute right-3 bottom-0 top-0 flex items-center pointer-events-none text-[#F6C6A7]/40">
            <GraduationCap className="w-44 h-44 -mr-6 stroke-[1]" />
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm flex items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-[#FFEFE4] flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6 text-[#D9762F]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#8C7E72]">Available Quizzes</p>
              <h3 className="text-2xl font-bold text-[#33291F] mt-0.5">{availableQuizzes.length}</h3>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm flex items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-[#E8F5E9] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-[#2E7D32]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#8C7E72]">Attempted Quizzes</p>
              <h3 className="text-2xl font-bold text-[#33291F] mt-0.5">{completedQuizzes.length}</h3>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm flex items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-[#FFEFE4] flex items-center justify-center shrink-0">
              <VideoIcon className="w-6 h-6 text-[#D9762F]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#8C7E72]">Shared Videos</p>
              <h3 className="text-2xl font-bold text-[#33291F] mt-0.5">{videos.length}</h3>
            </div>
          </div>
        </div>

        {/* Star Achievers & Top Winners Hall Showcase */}
        {achievers.length > 0 && (
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#33291F] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#D9762F] fill-amber-300" />
                Wall of Fame & Top Winners
              </h2>
              <Link to="/scoreboard" className="text-xs font-semibold text-[#D9762F] hover:underline flex items-center gap-1">
                View Full Scoreboard →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
              {achievers.slice(0, 6).map((ach) => (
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
                      <span className="text-[11px] font-medium text-[#8C7E72]">Score</span>
                      <span className="text-xs font-extrabold text-[#2E7D32]">{ach.scoreOrBadge}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Published Quizzes Section */}
        <div className="space-y-4 pt-2">
          <h2 className="text-lg font-bold text-[#33291F] tracking-tight">
            Published Quizzes
          </h2>

          {loading ? (
            <div className="bg-white rounded-3xl p-12 text-center text-[#8C7E72]">Loading quizzes...</div>
          ) : quizzes.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center text-[#8C7E72] text-sm border border-[#F5EBE1] shadow-sm">
              No published quizzes available at the moment. Check back soon!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {quizzes.map((quiz) => (
                <div key={quiz._id} className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm flex flex-col justify-between space-y-5 hover:shadow-md transition">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-[#FFEFE4] flex items-center justify-center">
                        {getSubjectIcon(quiz.subject)}
                      </div>
                      {quiz.hasSubmitted ? (
                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#F5F1EC] text-[#8C7E72]">
                          Submitted
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#E8F5E9] text-[#2E7D32]">
                          Active
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-[#33291F]">{quiz.subject || quiz.title}</h3>
                    <p className="text-xs text-[#8C7E72] line-clamp-2">{quiz.title} - {quiz.description || 'Assessment.'}</p>
                  </div>

                  {quiz.hasSubmitted ? (
                    <Link
                      to="/student/my-submissions"
                      className="w-full py-3 bg-[#F5F1EC] text-[#8C7E72] hover:text-[#33291F] font-semibold text-xs rounded-2xl flex items-center justify-center gap-1.5 transition"
                    >
                      View Results <Eye className="w-3.5 h-3.5" />
                    </Link>
                  ) : (
                    <Link
                      to={`/student/quiz/${quiz._id}/attempt`}
                      className="btn-marigold py-3 text-xs font-semibold rounded-2xl flex items-center justify-center gap-1.5"
                    >
                      Start Quiz <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Shared Study Videos Section */}
        <div className="space-y-4 pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#33291F] tracking-tight">
              Shared Study Videos
            </h2>
            <Link to="/student/videos" className="text-xs font-semibold text-[#D9762F] hover:underline">
              View All Videos →
            </Link>
          </div>

          {videos.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-xs text-[#8C7E72] border border-[#F5EBE1] shadow-sm">
              No video lectures uploaded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {videos.slice(0, 6).map((video) => (
                <div
                  key={video._id}
                  onClick={() => window.open(video.videoUrl, '_blank')}
                  className="bg-white rounded-3xl overflow-hidden border border-[#F5EBE1] shadow-sm group cursor-pointer hover:shadow-md transition"
                >
                  <div className="aspect-video bg-slate-900 relative overflow-hidden">
                    <img
                      src={video.thumbnailUrl || 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&q=80'}
                      alt={video.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-[#D9762F]/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>
                  </div>
                  <div className="p-4 space-y-1">
                    <h3 className="font-bold text-sm text-[#33291F]">{video.title}</h3>
                    <p className="text-xs text-[#8C7E72]">{video.subject} • {video.classGroup || 'All Classes'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default StudentDashboard;
