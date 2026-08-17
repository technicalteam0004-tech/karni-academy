import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import { useAuth } from '../../context/AuthContext';
import {
  BookOpen,
  Clock,
  CheckCircle,
  Video as VideoIcon,
  PlayCircle,
  Award,
  ArrowRight,
  Lock,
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

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Welcome Banner */}
        <div className="calm-card p-6 sm:p-8 bg-[#F9F7F1] border border-[#EAE7DF] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
          <div className="space-y-1">
            <span className="badge-sage uppercase tracking-wider text-[10px]">
              Roll No: {user?.rollNo}
            </span>
            <h1 className="text-2xl sm:text-3xl font-medium text-[#2B2E27] tracking-tight mt-1">
              Welcome back, {user?.name}!
            </h1>
            <p className="text-sm text-[#7A7D73]">
              Attempt published quizzes and view video lectures shared by your teacher.
            </p>
          </div>

          <Link to="/student/my-submissions" className="btn-sage">
            <Award className="w-4 h-4" /> View My Scores
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="calm-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E4E7DD] text-[#6B8058] flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#7A7D73] uppercase tracking-wider">Available Quizzes</p>
              <h3 className="text-2xl font-bold text-[#2B2E27]">{availableQuizzes.length}</h3>
            </div>
          </div>

          <div className="calm-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E2ECE0] text-[#3B5729] flex items-center justify-center flex-shrink-0">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#7A7D73] uppercase tracking-wider">Attempted Quizzes</p>
              <h3 className="text-2xl font-bold text-[#2B2E27]">{completedQuizzes.length}</h3>
            </div>
          </div>

          <div className="calm-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E4E7DD] text-[#6B8058] flex items-center justify-center flex-shrink-0">
              <VideoIcon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#7A7D73] uppercase tracking-wider">Shared Videos</p>
              <h3 className="text-2xl font-bold text-[#2B2E27]">{videos.length}</h3>
            </div>
          </div>
        </div>

        {/* Available Quizzes Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-medium text-[#2B2E27] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#6B8058]" />
              Published Quizzes
            </h2>
            <Link to="/student/my-submissions" className="text-xs font-semibold text-[#6B8058] hover:underline">
              View Past Attempts &rarr;
            </Link>
          </div>

          {loading ? (
            <div className="calm-card p-8 text-center text-[#7A7D73]">Loading quizzes...</div>
          ) : quizzes.length === 0 ? (
            <div className="calm-card p-8 text-center text-[#7A7D73]">
              No quizzes published by teacher yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {quizzes.map((quiz) => (
                <div key={quiz._id} className="calm-card p-6 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="badge-sage text-xs">
                        {quiz.subject}
                      </span>
                      {quiz.hasSubmitted ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E2ECE0] text-[#3B5729] flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Submitted
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E4E7DD] text-[#6B8058]">
                          Active
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-[#2B2E27]">{quiz.title}</h3>
                    {quiz.description && (
                      <p className="text-xs text-[#7A7D73] line-clamp-2">{quiz.description}</p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#EAE7DF] space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#7A7D73]">
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" /> {quiz.questions?.length || 0} Questions
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {quiz.timeLimit ? `${quiz.timeLimit} Mins` : 'Unlimited'}
                      </span>
                    </div>

                    {quiz.hasSubmitted ? (
                      <Link
                        to="/student/my-submissions"
                        className="btn-sage-secondary w-full text-xs"
                      >
                        <Lock className="w-3.5 h-3.5 text-[#7A7D73]" /> View Result ({quiz.submission?.score} / {quiz.submission?.totalMarks})
                      </Link>
                    ) : (
                      <Link
                        to={`/student/quiz/${quiz._id}/attempt`}
                        className="btn-sage w-full text-xs"
                      >
                        Start Quiz <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Shared Study Videos Preview */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-medium text-[#2B2E27] flex items-center gap-2">
              <VideoIcon className="w-5 h-5 text-[#6B8058]" />
              Shared Study Videos
            </h2>
            <Link to="/student/videos" className="text-xs font-semibold text-[#6B8058] hover:underline">
              View All Videos &rarr;
            </Link>
          </div>

          {videos.length === 0 ? (
            <div className="calm-card p-6 text-center text-[#7A7D73] text-sm">
              No study videos shared by teacher yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {videos.slice(0, 4).map((video) => (
                <Link
                  key={video._id}
                  to="/student/videos"
                  className="calm-card overflow-hidden group hover:-translate-y-0.5 transition"
                >
                  <div className="aspect-video bg-[#2B2E27] relative">
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <PlayCircle className="w-10 h-10 text-white drop-shadow-md group-hover:scale-105 transition" />
                    </div>
                  </div>
                  <div className="p-3.5">
                    <span className="badge-sage text-[10px]">
                      {video.subject}
                    </span>
                    <h4 className="font-semibold text-sm text-[#2B2E27] line-clamp-1 mt-1">
                      {video.title}
                    </h4>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default StudentDashboard;
