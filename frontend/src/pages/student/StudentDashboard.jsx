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
  Clock,
  FileText,
  ChevronRight,
} from 'lucide-react';
import { SkeletonGrid, Skeleton } from '../../components/Skeleton';
import clientCache from '../../services/clientCache';

const StudentDashboard = () => {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState(() => clientCache.get('student_dash_quizzes') || []);
  const [videos, setVideos] = useState(() => clientCache.get('student_dash_videos') || []);
  const [achievers, setAchievers] = useState(() => clientCache.get('student_dash_achievers') || []);
  const [loading, setLoading] = useState(() => !clientCache.has('student_dash_quizzes'));

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      if (!clientCache.has('student_dash_quizzes')) {
        setLoading(true);
      }
      // Fetch all three endpoints in parallel without blocking one on another
      const [quizResult, videoResult, achieversResult] = await Promise.allSettled([
        api.get('/quiz/all'),
        api.get('/video/all'),
        api.get('/achievers'),
      ]);

      if (quizResult.status === 'fulfilled') {
        const qData = quizResult.value.data || [];
        setQuizzes(qData);
        clientCache.set('student_dash_quizzes', qData);
      }
      if (videoResult.status === 'fulfilled') {
        const vData = videoResult.value.data || [];
        setVideos(vData);
        clientCache.set('student_dash_videos', vData);
      }
      if (achieversResult.status === 'fulfilled') {
        const aData = achieversResult.value.data || [];
        setAchievers(aData);
        clientCache.set('student_dash_achievers', aData);
      }
    } catch (err) {
      console.error('Error fetching student dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const completedQuizzes = quizzes.filter((q) => q.hasSubmitted);
  const availableQuizzes = quizzes.filter((q) => !q.hasSubmitted);
  const latestQuiz = availableQuizzes[0] || quizzes[0] || null;

  // Helper icon by subject
  const getSubjectIcon = (subject = '') => {
    const s = subject.toLowerCase();
    if (s.includes('math')) return <Calculator className="w-5 h-5 text-[#7D7067]" />;
    if (s.includes('physic')) return <Atom className="w-5 h-5 text-[#7D7067]" />;
    return <Microscope className="w-5 h-5 text-[#7D7067]" />;
  };

  return (
    <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-7 pb-24 md:pb-12">
        
        {/* Welcome Hero Banner Card (Soft Taupe/Gray Card) */}
        <div className="bg-[#EAE5DF] border border-[#E2DDD7] rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center relative overflow-hidden shadow-xs">
          <div className="space-y-3 relative z-10 max-w-xl w-full">
            <h1 className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#33291F]">
              Welcome back, {user?.name || 'Student'}!
            </h1>
            <p className="text-xs sm:text-sm text-[#7D7067] font-medium leading-relaxed">
              Continue your journey towards academic excellence. You have {availableQuizzes.length} pending quizzes today.
            </p>

            {/* Direct Latest Uploaded Quiz CTA in place of Resume Studies */}
            {latestQuiz ? (
              <div className="pt-2">
                <div className="bg-white/90 backdrop-blur-xs border border-[#D5CEC7] rounded-2xl p-4 sm:p-5 shadow-sm space-y-2.5 max-w-md">
                  {/* Line 1: Yellow words badge and timer */}
                  <div className="flex items-center gap-2">
                    <span className="bg-[#FFF8EE] text-[#D97706] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border border-[#FDE68A]">
                      Latest: {latestQuiz.subject || 'General'}
                    </span>
                    <span className="text-[11px] font-bold text-[#7D7067] flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#A09387]" />
                      {latestQuiz.timerMode === 'perQuestion' || latestQuiz.timerMode === 'perQuestionWithPrevious'
                        ? `${latestQuiz.timePerQuestion || 60}s / Q`
                        : latestQuiz.timeLimit
                        ? `${latestQuiz.timeLimit} Mins`
                        : 'Unlimited'}
                    </span>
                  </div>

                  {/* Line 2: Quiz Title */}
                  <h3 className="text-base sm:text-lg font-extrabold text-[#33291F] leading-snug">
                    {latestQuiz.title}
                  </h3>

                  {/* Line 3: Action Button starting from the same left space */}
                  <div className="pt-1">
                    {latestQuiz.hasSubmitted ? (
                      <Link
                        to={`/student/my-submissions?tab=submissions&quizId=${latestQuiz._id}`}
                        className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-6 py-2.5 rounded-xl font-bold text-xs shadow-md transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        View Result <Eye className="w-4 h-4" />
                      </Link>
                    ) : (
                      <Link
                        to={`/student/quiz/${latestQuiz._id}/attempt`}
                        className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-6 py-2.5 rounded-xl font-bold text-xs shadow-md transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        Start Quiz <ArrowRight className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-1">
                <a
                  href="#available-quizzes-section"
                  className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-6 py-3 rounded-xl font-bold text-xs shadow-md transition inline-flex items-center gap-2 cursor-pointer"
                >
                  Explore Quizzes <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            )}
          </div>

          {/* Watermark Karni Academy Logo */}
          <div className="absolute right-2 -bottom-4 top-0 flex items-center pointer-events-none opacity-15">
            <img
              src="/karniacademy.png"
              alt=""
              className="w-44 h-44 sm:w-52 sm:h-52 object-contain rounded-full"
            />
          </div>
        </div>

        {/* Vertically Stacked Full-Width Stat Cards (Interactive Links) */}
        <div className="space-y-4">
          
          {/* Card 1: Available Quizzes */}
          <Link
            to="/student/my-submissions?tab=quizzes"
            className="bg-white rounded-2xl p-5 border border-[#F2E6DF] shadow-sm flex items-center justify-between hover:shadow-md hover:border-[#7A1F1F]/40 transition group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#7D7067] uppercase tracking-wider group-hover:text-[#7A1F1F] transition">
                  AVAILABLE QUIZZES
                </p>
                <h3 className="text-2xl font-extrabold text-[#7A1F1F] mt-0.5">
                  {availableQuizzes.length}
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold text-[#7D7067] group-hover:text-[#7A1F1F] transition pr-1">
              <span className="hidden sm:inline">View Quizzes</span>
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          {/* Card 2: Attempted Quizzes */}
          <Link
            to="/student/my-submissions?tab=submissions"
            className="bg-white rounded-2xl p-5 border border-[#F2E6DF] shadow-sm flex items-center justify-between hover:shadow-md hover:border-[#F5B027]/60 transition group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#F5B027] text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#7D7067] uppercase tracking-wider group-hover:text-[#D97706] transition">
                  ATTEMPTED QUIZZES
                </p>
                <h3 className="text-2xl font-extrabold text-[#F5B027] mt-0.5">
                  {completedQuizzes.length}
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold text-[#7D7067] group-hover:text-[#D97706] transition pr-1">
              <span className="hidden sm:inline">View Results</span>
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

          {/* Card 3: Shared Videos */}
          <Link
            to="/student/videos"
            className="bg-white rounded-2xl p-5 border border-[#F2E6DF] shadow-sm flex items-center justify-between hover:shadow-md hover:border-[#33291F]/40 transition group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#EAE5DF] text-[#33291F] flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition">
                <VideoIcon className="w-6 h-6 text-[#33291F]" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#7D7067] uppercase tracking-wider group-hover:text-[#33291F] transition">
                  VIDEOS AVAILABLE
                </p>
                <h3 className="text-2xl font-extrabold text-[#33291F] mt-0.5">
                  {videos.length}
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold text-[#7D7067] group-hover:text-[#33291F] transition pr-1">
              <span className="hidden sm:inline">Watch Videos</span>
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition" />
            </div>
          </Link>

        </div>

        {/* Available Quizzes Section */}
        <div id="available-quizzes-section" className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#33291F] tracking-tight">
              Available Quizzes
            </h2>
            <Link to="/student/my-submissions" className="text-xs font-bold text-[#7A1F1F] hover:underline">
              View All
            </Link>
          </div>

          {loading ? (
            <SkeletonGrid count={3} />
          ) : quizzes.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center text-[#7D7067] text-sm border border-[#F2E6DF] shadow-sm">
              No published quizzes available at the moment. Check back soon!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {quizzes.slice(0, 3).map((quiz) => (
                <div
                  key={quiz._id}
                  className="bg-white rounded-3xl p-6 border border-[#F2E6DF] shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition relative overflow-hidden"
                >
                  <div className="space-y-3">
                    {/* Top Row: Subject Tag + Subject Icon */}
                    <div className="flex items-center justify-between">
                      <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#F5E0D8]">
                        {quiz.subject || 'GENERAL'}
                      </span>
                      {getSubjectIcon(quiz.subject)}
                    </div>

                    {/* Quiz Title */}
                    <h3 className="text-lg font-extrabold text-[#33291F] leading-snug">
                      {quiz.title}
                    </h3>

                    {/* Description if present */}
                    {quiz.description && (
                      <p className="text-xs text-[#7D7067] line-clamp-2 leading-relaxed">
                        {quiz.description}
                      </p>
                    )}

                    {/* Meta Row: Questions Count & Time Duration */}
                    <div className="flex items-center gap-4 text-xs font-semibold text-[#7D7067] pt-1">
                      <span className="flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-[#9E9085]" />
                        {quiz.questions?.length || 0} Questions
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#9E9085]" />
                        {quiz.timerMode === 'perQuestion' || quiz.timerMode === 'perQuestionWithPrevious'
                          ? `${quiz.timePerQuestion || 60}s/Q`
                          : quiz.timeLimit
                          ? `${quiz.timeLimit} Mins`
                          : 'Unlimited'}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Button */}
                  {quiz.hasSubmitted ? (
                    <Link
                      to={`/student/my-submissions?tab=submissions&quizId=${quiz._id}`}
                      className="w-full py-3 bg-[#EAE5DF] hover:bg-[#ded7d0] text-[#7D7067] font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition text-center cursor-pointer"
                    >
                      View Results <Eye className="w-4 h-4" />
                    </Link>
                  ) : (
                    <Link
                      to={`/student/quiz/${quiz._id}/attempt`}
                      className="w-full py-3 bg-[#F5B027] hover:bg-[#E29E1B] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition text-center cursor-pointer"
                    >
                      Start Quiz <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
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
