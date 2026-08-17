import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  FileText,
  Users,
  Video,
  PlusCircle,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  BarChart2,
  Clock,
  BookOpen,
} from 'lucide-react';

const TeacherDashboard = () => {
  const [quizzes, setQuizzes] = useState([]);
  const [videos, setVideos] = useState([]);
  const [recentSubmissions, setRecentSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [quizRes, videoRes, subRes] = await Promise.all([
        api.get('/quiz/all'),
        api.get('/video/all'),
        api.get('/teacher/recent-submissions'),
      ]);
      setQuizzes(quizRes.data);
      setVideos(videoRes.data);
      setRecentSubmissions(subRes.data);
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

  const publishedCount = quizzes.filter((q) => q.isPublished).length;
  const totalSubmissionsCount = quizzes.reduce((acc, q) => acc + (q.submissionCount || 0), 0);

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Banner Section */}
        <div className="calm-card p-6 sm:p-8 bg-[#F9F7F1] border border-[#EAE7DF] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
          <div className="space-y-1 max-w-xl">
            <span className="badge-sage uppercase tracking-wider text-[10px]">Faculty Control</span>
            <h1 className="text-2xl sm:text-3xl font-medium text-[#2B2E27] tracking-tight mt-1">
              Teacher Workspace
            </h1>
            <p className="text-sm text-[#7A7D73] leading-relaxed">
              Create interactive quizzes, track student evaluation responses, and manage video resources.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Link to="/teacher/quiz/create" className="btn-sage">
              <PlusCircle className="w-4 h-4" />
              New Quiz
            </Link>
            <Link to="/teacher/videos" className="btn-sage-secondary">
              <Video className="w-4 h-4 text-[#6B8058]" />
              Manage Videos
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="calm-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E4E7DD] text-[#6B8058] flex items-center justify-center flex-shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#7A7D73] uppercase tracking-wider">Total Quizzes</p>
              <h3 className="text-2xl font-bold text-[#2B2E27]">{quizzes.length}</h3>
            </div>
          </div>

          <div className="calm-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E2ECE0] text-[#3B5729] flex items-center justify-center flex-shrink-0">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#7A7D73] uppercase tracking-wider">Published</p>
              <h3 className="text-2xl font-bold text-[#2B2E27]">{publishedCount}</h3>
            </div>
          </div>

          <div className="calm-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E4E7DD] text-[#6B8058] flex items-center justify-center flex-shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#7A7D73] uppercase tracking-wider">Submissions</p>
              <h3 className="text-2xl font-bold text-[#2B2E27]">{totalSubmissionsCount}</h3>
            </div>
          </div>

          <div className="calm-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E4E7DD] text-[#6B8058] flex items-center justify-center flex-shrink-0">
              <Video className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#7A7D73] uppercase tracking-wider">Videos Shared</p>
              <h3 className="text-2xl font-bold text-[#2B2E27]">{videos.length}</h3>
            </div>
          </div>
        </div>

        {/* Content Section: Quizzes List & Recent Submissions Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Quizzes Table (2 Cols) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-medium text-[#2B2E27] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#6B8058]" />
                All Created Quizzes
              </h2>
              <Link to="/teacher/quiz/create" className="text-xs font-semibold text-[#6B8058] hover:underline">
                + Create New
              </Link>
            </div>

            {loading ? (
              <div className="calm-card p-8 text-center text-[#7A7D73]">Loading quizzes...</div>
            ) : quizzes.length === 0 ? (
              <div className="calm-card p-8 text-center space-y-3">
                <p className="text-[#7A7D73]">No quizzes created yet.</p>
                <Link to="/teacher/quiz/create" className="btn-sage">
                  Create First Quiz
                </Link>
              </div>
            ) : (
              <div className="space-y-3.5">
                {quizzes.map((quiz) => (
                  <div
                    key={quiz._id}
                    className="calm-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition hover:border-[#6B8058]/30"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-[#2B2E27] text-base">{quiz.title}</span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E4E7DD] text-[#2B2E27]">
                          {quiz.subject}
                        </span>
                        {quiz.isPublished ? (
                          <span className="badge-published text-xs px-2.5 py-0.5 rounded-full">Published</span>
                        ) : (
                          <span className="badge-draft text-xs px-2.5 py-0.5 rounded-full">Draft</span>
                        )}
                      </div>
                      <p className="text-xs text-[#7A7D73] line-clamp-1">
                        {quiz.description || 'No description provided'}
                      </p>
                      <div className="flex items-center gap-4 text-xs text-[#7A7D73] pt-1">
                        <span className="flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5 text-[#7A7D73]" />
                          {quiz.questions?.length || 0} Questions
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#7A7D73]" />
                          {quiz.timeLimit ? `${quiz.timeLimit} Mins` : 'Unlimited'}
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-[#6B8058]">
                          <Users className="w-3.5 h-3.5" />
                          {quiz.submissionCount || 0} Submissions
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        onClick={() => handleTogglePublish(quiz)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1 ${
                          quiz.isPublished
                            ? 'bg-[#EAE7DF] text-[#7A7D73] hover:bg-[#D9D6CE]'
                            : 'bg-[#E2ECE0] text-[#3B5729] hover:bg-[#D4E3D1]'
                        }`}
                      >
                        {quiz.isPublished ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                        {quiz.isPublished ? 'Unpublish' : 'Publish'}
                      </button>

                      <Link
                        to={`/teacher/quiz/${quiz._id}/results`}
                        className="btn-sage-secondary py-1.5 px-3 text-xs"
                      >
                        <BarChart2 className="w-3.5 h-3.5 text-[#6B8058]" />
                        Results
                      </Link>

                      <Link
                        to={`/teacher/quiz/${quiz._id}/edit`}
                        className="p-2 text-[#7A7D73] hover:text-[#2B2E27] hover:bg-[#E4E7DD] rounded-full transition"
                        title="Edit Quiz"
                      >
                        <Edit className="w-4 h-4" />
                      </Link>

                      <button
                        onClick={() => handleDeleteQuiz(quiz._id)}
                        className="p-2 text-[#7A7D73] hover:text-[#9B3C3C] hover:bg-[#FDF2F2] rounded-full transition"
                        title="Delete Quiz"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Submissions Feed (1 Col) */}
          <div className="space-y-4">
            <h2 className="text-xl font-medium text-[#2B2E27] flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#6B8058]" />
              Recent Submissions
            </h2>

            <div className="calm-card p-5 space-y-3">
              {recentSubmissions.length === 0 ? (
                <p className="text-xs text-[#7A7D73] text-center py-6">No student submissions recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#EAE7DF]">
                  {recentSubmissions.map((sub) => (
                    <div key={sub._id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-[#2B2E27]">
                          {sub.studentId?.name || 'Student'} ({sub.studentId?.rollNo})
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E2ECE0] text-[#3B5729] font-bold text-xs">
                          {sub.score} / {sub.totalMarks}
                        </span>
                      </div>
                      <p className="text-xs text-[#7A7D73]">
                        Quiz: <span className="font-medium text-[#2B2E27]">{sub.quizId?.title || 'Quiz'}</span>
                      </p>
                      <p className="text-[10px] text-[#7A7D73]">
                        Submitted: {new Date(sub.submittedAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TeacherDashboard;
