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
} from 'lucide-react';

const StudentDashboard = () => {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState([]);
  const [videos, setVideos] = useState([]);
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
      setQuizzes(quizRes.data);
      setVideos(videoRes.data);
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
              Welcome back, {user?.name || 'Komal Prajapati'}!
            </h1>
            <p className="text-sm text-[#7D6E63] leading-relaxed">
              Attempt published quizzes and view video lectures shared by your teacher.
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
              <h3 className="text-2xl font-bold text-[#33291F] mt-0.5">{availableQuizzes.length || 3}</h3>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm flex items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-[#E8F5E9] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-[#2E7D32]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#8C7E72]">Attempted Quizzes</p>
              <h3 className="text-2xl font-bold text-[#33291F] mt-0.5">{completedQuizzes.length || 1}</h3>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm flex items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-[#FFEFE4] flex items-center justify-center shrink-0">
              <VideoIcon className="w-6 h-6 text-[#D9762F]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#8C7E72]">Shared Videos</p>
              <h3 className="text-2xl font-bold text-[#33291F] mt-0.5">{videos.length || 3}</h3>
            </div>
          </div>
        </div>

        {/* Published Quizzes Section */}
        <div className="space-y-4 pt-2">
          <h2 className="text-lg font-bold text-[#33291F] tracking-tight">
            Published Quizzes
          </h2>

          {loading ? (
            <div className="bg-white rounded-3xl p-12 text-center text-[#8C7E72]">Loading quizzes...</div>
          ) : quizzes.length === 0 ? (
            /* Mockup Demonstration Quizzes if database has no quizzes yet */
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Quiz 1: Math */}
              <div className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm flex flex-col justify-between space-y-5 hover:shadow-md transition">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-[#FFEFE4] flex items-center justify-center">
                      <Calculator className="w-5 h-5 text-[#D9762F]" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#E8F5E9] text-[#2E7D32]">
                      Active
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#33291F]">Math</h3>
                  <p className="text-xs text-[#8C7E72] leading-relaxed">
                    Algebra & Geometry Basics - Term 1 Assessment.
                  </p>
                </div>

                <Link
                  to="/student/my-submissions"
                  className="btn-marigold py-3 text-xs font-semibold rounded-2xl flex items-center justify-center gap-1.5"
                >
                  Start Quiz <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {/* Quiz 2: Physics */}
              <div className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm flex flex-col justify-between space-y-5 hover:shadow-md transition">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-[#FFEFE4] flex items-center justify-center">
                      <Atom className="w-5 h-5 text-[#D9762F]" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#E8F5E9] text-[#2E7D32]">
                      Active
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#33291F]">Physics</h3>
                  <p className="text-xs text-[#8C7E72] leading-relaxed">
                    Kinematics and Dynamics - Chapter 4 Review.
                  </p>
                </div>

                <Link
                  to="/student/my-submissions"
                  className="btn-marigold py-3 text-xs font-semibold rounded-2xl flex items-center justify-center gap-1.5"
                >
                  Start Quiz <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {/* Quiz 3: Biology (Submitted) */}
              <div className="bg-white rounded-3xl p-6 border border-[#F5EBE1] shadow-sm flex flex-col justify-between space-y-5 hover:shadow-md transition">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-[#FFEFE4] flex items-center justify-center">
                      <Microscope className="w-5 h-5 text-[#D9762F]" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#F5F1EC] text-[#8C7E72]">
                      Submitted
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#33291F]">Biology</h3>
                  <p className="text-xs text-[#8C7E72] leading-relaxed">
                    Cell Structure and Function - Midterm Practice.
                  </p>
                </div>

                <Link
                  to="/student/my-submissions"
                  className="w-full py-3 bg-[#F5F1EC] text-[#8C7E72] hover:text-[#33291F] font-semibold text-xs rounded-2xl flex items-center justify-center gap-1.5 transition"
                >
                  View Results <Eye className="w-3.5 h-3.5" />
                </Link>
              </div>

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
          <h2 className="text-lg font-bold text-[#33291F] tracking-tight">
            Shared Study Videos
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            
            {/* Video 1 */}
            <div className="bg-white rounded-3xl overflow-hidden border border-[#F5EBE1] shadow-sm group">
              <div className="aspect-video bg-slate-900 relative overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&q=80"
                  alt="Introduction to Calculus"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-[#D9762F]/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </div>
                </div>
                <div className="absolute bottom-3 right-3 bg-black/75 backdrop-blur-sm text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-lg">
                  12:45
                </div>
              </div>
              <div className="p-4 space-y-1">
                <h3 className="font-bold text-sm text-[#33291F]">Introduction to Calculus</h3>
                <p className="text-xs text-[#8C7E72]">Prof. Sharma • Math</p>
              </div>
            </div>

            {/* Video 2 */}
            <div className="bg-white rounded-3xl overflow-hidden border border-[#F5EBE1] shadow-sm group">
              <div className="aspect-video bg-slate-900 relative overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=600&q=80"
                  alt="Newton's Laws Explained"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-[#D9762F]/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </div>
                </div>
                <div className="absolute bottom-3 right-3 bg-black/75 backdrop-blur-sm text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-lg">
                  24:10
                </div>
              </div>
              <div className="p-4 space-y-1">
                <h3 className="font-bold text-sm text-[#33291F]">Newton's Laws Explained</h3>
                <p className="text-xs text-[#8C7E72]">Dr. Patel • Physics</p>
              </div>
            </div>

            {/* Video 3 */}
            <div className="bg-white rounded-3xl overflow-hidden border border-[#F5EBE1] shadow-sm group">
              <div className="aspect-video bg-slate-900 relative overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1507668077129-56e32842fceb?w=600&q=80"
                  alt="Chemical Bonding Basics"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-[#D9762F]/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </div>
                </div>
                <div className="absolute bottom-3 right-3 bg-black/75 backdrop-blur-sm text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-lg">
                  18:30
                </div>
              </div>
              <div className="p-4 space-y-1">
                <h3 className="font-bold text-sm text-[#33291F]">Chemical Bonding Basics</h3>
                <p className="text-xs text-[#8C7E72]">Ms. Gupta • Chemistry</p>
              </div>
            </div>

          </div>
        </div>
      </main>

      {/* Footer matching Mockups */}
      <footer className="bg-[#FFEFE4]/60 border-t border-[#F5EBE1] py-6 text-xs text-[#8C7E72]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2024 Karni Academy. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span className="hover:text-[#33291F] cursor-pointer">Privacy Policy</span>
            <span className="hover:text-[#33291F] cursor-pointer">Terms of Service</span>
            <span className="hover:text-[#33291F] cursor-pointer">Support</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default StudentDashboard;

