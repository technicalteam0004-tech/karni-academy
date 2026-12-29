import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Video as VideoIcon,
  Plus,
  Trash2,
  Edit,
  ExternalLink,
  Search,
  ArrowLeft,
  Tv,
  X,
  PlayCircle,
  Play,
  LayoutGrid,
  FileText,
  Trophy,
  User,
  LogOut,
  GraduationCap,
  Users,
} from 'lucide-react';
import { SkeletonGrid } from '../../components/Skeleton';
import clientCache from '../../services/clientCache';

const TeacherVideos = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const [videos, setVideos] = useState(() => clientCache.get('teacher_videos') || []);
  const [loading, setLoading] = useState(() => !clientCache.has('teacher_videos'));
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingVideo, setEditingVideo] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    youtubeUrl: '',
    subject: '',
  });
  const [previewId, setPreviewId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async (silent = false) => {
    try {
      if (!silent && !clientCache.has('teacher_videos') && videos.length === 0) {
        setLoading(true);
      }
      const res = await api.get('/video/all');
      const vData = res.data || [];
      setVideos(vData);
      clientCache.set('teacher_videos', vData);
    } catch (err) {
      console.error('Failed to fetch videos:', err);
    } finally {
      setLoading(false);
    }
  };

  const extractYoutubeId = (url) => {
    if (!url) return '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && /^[A-Za-z0-9_-]{11}$/.test(match[2]) ? match[2] : '';
  };

  const handleUrlChange = (e) => {
    const url = e.target.value;
    setFormData({ ...formData, youtubeUrl: url });
    const id = extractYoutubeId(url);
    setPreviewId(id);
  };

  const handleOpenAddModal = () => {
    setEditingVideo(null);
    setFormData({ title: '', description: '', youtubeUrl: '', subject: '' });
    setPreviewId('');
    setError('');
    setShowModal(true);
  };

  const handleEditClick = (video) => {
    setEditingVideo(video);
    setFormData({
      title: video.title || '',
      description: video.description || '',
      youtubeUrl: `https://www.youtube.com/watch?v=${video.youtubeVideoId}`,
      subject: video.subject || '',
    });
    setPreviewId(video.youtubeVideoId || '');
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.title || !formData.youtubeUrl || !formData.subject) {
      setError('Please provide Video Title, YouTube Link, and Subject.');
      return;
    }

    try {
      setSubmitting(true);
      if (editingVideo) {
        const res = await api.put(`/video/${editingVideo._id}`, formData);
        const nextVideos = videos.map((v) => (v._id === editingVideo._id ? res.data : v));
        setVideos(nextVideos);
        clientCache.set('teacher_videos', nextVideos);
      } else {
        const res = await api.post('/video/upload', formData);
        const nextVideos = [res.data, ...videos];
        setVideos(nextVideos);
        clientCache.set('teacher_videos', nextVideos);
      }
      setShowModal(false);
      setEditingVideo(null);
      setFormData({ title: '', description: '', youtubeUrl: '', subject: '' });
      setPreviewId('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save video.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this shared video?')) return;
    try {
      await api.delete(`/video/${id}`);
      const nextVideos = videos.filter((v) => v._id !== id);
      setVideos(nextVideos);
      clientCache.set('teacher_videos', nextVideos);
    } catch (err) {
      alert('Failed to delete video.');
    }
  };

  const filteredVideos = videos.filter(
    (v) =>
      (v.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (v.subject || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const currentPath = location.pathname;

  return (
    <div className="min-h-screen bg-[#FDF6F3] flex font-sans text-[#33291F]">
      
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside className="hidden md:flex flex-col w-64 fixed left-0 top-0 bottom-0 bg-[#FAF5F2] border-r border-[#E8DCD5] z-40 p-5 justify-between">
        <div className="space-y-6">
          
          {/* Logo & Title */}
          <div className="space-y-4">
            <Link to="/teacher/dashboard" className="flex items-center gap-2.5">
              <img
                src="/karniacademy.png"
                alt="Karni Academy"
                className="w-10 h-10 object-cover rounded-xl border border-[#F2E6DF] shadow-xs"
              />
              <div>
                <span className="font-rounded font-extrabold text-lg leading-tight text-[#7A1F1F] tracking-tight block">
                  Karni Academy
                </span>
                <span className="text-[10px] font-bold text-[#7D7067] uppercase tracking-wider block">
                  Faculty Admin
                </span>
              </div>
            </Link>

            {/* Teacher Profile Card Row */}
            <div className="p-3 bg-white rounded-2xl border border-[#F2E6DF] shadow-xs flex items-center gap-3">
              {user?.profilePicUrl ? (
                <img
                  src={user.profilePicUrl}
                  alt="Profile Avatar"
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#7A1F1F]/20 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                  {(user?.username || user?.name || 'T')[0].toUpperCase()}
                </div>
              )}
              <div className="overflow-hidden">
                <h4 className="font-extrabold text-xs text-[#33291F] truncate">
                  {user?.username || user?.name || 'Teacher Faculty'}
                </h4>
                <p className="text-[10px] font-semibold text-[#7D7067]">Role: Teacher</p>
              </div>
            </div>
          </div>

          {/* Vertical Navigation Links */}
          <nav className="space-y-1.5 pt-2">
            <Link
              to="/teacher/dashboard"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/dashboard'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              Teacher Portal
            </Link>

            <Link
              to="/teacher/students"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/students'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <Users className="w-4 h-4" />
              Students
            </Link>

            <Link
              to="/teacher/quizzes"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath.includes('/quiz')
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <FileText className="w-4 h-4" />
              Quizzes
            </Link>

            <Link
              to="/teacher/videos"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/videos'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <VideoIcon className="w-4 h-4" />
              Videos
            </Link>

            <Link
              to="/teacher/scoreboard"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/scoreboard'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <Trophy className="w-4 h-4" />
              Leaderboard
            </Link>

            <Link
              to="/teacher/profile"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/profile'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <User className="w-4 h-4" />
              Profile Settings
            </Link>
          </nav>
        </div>

        {/* Sidebar Footer Logout */}
        <button
          onClick={() => {
            logout();
            navigate('/teacher/login');
          }}
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Log out
        </button>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 md:ml-64 flex flex-col min-w-0">
        
        {/* TOP BAR */}
        <header className="bg-[#FDF6F3] border-b border-[#F2E6DF] px-4 sm:px-8 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <Tv className="w-6 h-6 text-[#7A1F1F]" />
            <h1 className="font-rounded font-extrabold text-xl sm:text-2xl text-[#33291F]">
              Video Resource Library
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/teacher/profile')}
              className="flex items-center gap-2 cursor-pointer group"
              title="Profile Settings"
            >
              <span className="hidden sm:block text-right text-xs font-extrabold text-[#33291F]">
                {user?.username || 'Teacher Faculty'}
              </span>
              {user?.profilePicUrl ? (
                <img
                  src={user.profilePicUrl}
                  alt="Profile"
                  className="w-9 h-9 rounded-full object-cover border-2 border-[#7A1F1F]/20 shadow-xs group-hover:scale-105 transition"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-extrabold text-xs shadow-xs group-hover:scale-105 transition">
                  {(user?.username || 'T')[0].toUpperCase()}
                </div>
              )}
            </button>
          </div>
        </header>

        {/* MAIN BODY CONTAINER */}
        <main className="p-4 sm:p-8 space-y-6 pb-24 md:pb-12">
          
          {/* Header Action Row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <button
                onClick={() => navigate('/teacher/dashboard')}
                className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer mb-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Dashboard
              </button>
              <h2 className="text-xl font-extrabold text-[#33291F]">
                Study Video Lectures
              </h2>
            </div>

            <button
              onClick={handleOpenAddModal}
              className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-5 py-3 rounded-xl font-extrabold text-xs shadow-sm flex items-center gap-2 transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" /> Share YouTube Video
            </button>
          </div>

          {/* Search Input Bar */}
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search videos by title or subject..."
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#A09387] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition shadow-xs"
            />
          </div>

          {/* Videos Grid */}
          {loading ? (
            <SkeletonGrid count={3} />
          ) : filteredVideos.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center space-y-4 border border-[#F2E6DF] shadow-xs max-w-md mx-auto">
              <VideoIcon className="w-12 h-12 text-[#7A1F1F] mx-auto" />
              <h3 className="text-base font-extrabold text-[#33291F]">No videos shared yet</h3>
              <p className="text-[#7D7067] text-xs leading-relaxed">
                Click "+ Share YouTube Video" to add educational video links for your students.
              </p>
              <button
                onClick={handleOpenAddModal}
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-2.5 px-6 rounded-xl font-bold text-xs shadow-xs transition cursor-pointer"
              >
                + Share First Video
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVideos.map((video) => (
                <div
                  key={video._id}
                  className="bg-white rounded-3xl border border-[#F2E6DF] shadow-xs overflow-hidden flex flex-col justify-between hover:shadow-md transition group"
                >
                  {/* Thumbnail Container */}
                  <div
                    onClick={() => setSelectedVideo(video)}
                    className="relative aspect-video bg-[#33291F] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                      <div className="w-12 h-12 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center shadow-md border-2 border-white group-hover:scale-110 transition">
                        <PlayCircle className="w-7 h-7" />
                      </div>
                    </div>
                  </div>

                  {/* Details Container */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-1.5">
                      <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#F5E0D8] inline-block">
                        {video.subject || 'General'}
                      </span>
                      <h3 className="font-extrabold text-[#33291F] text-base leading-snug line-clamp-2">
                        {video.title}
                      </h3>
                      {video.description && (
                        <p className="text-xs text-[#7D7067] line-clamp-2 leading-relaxed">
                          {video.description}
                        </p>
                      )}
                    </div>

                    {/* Bottom Action Row: Watch in App, Open in YouTube, Edit, Delete */}
                    <div className="flex flex-col gap-3 pt-3 border-t border-[#F2E6DF]">
                      <div className="flex items-center justify-between gap-2">
                        {/* Watch in App */}
                        <button
                          onClick={() => setSelectedVideo(video)}
                          className="px-3 py-1.5 rounded-xl bg-[#7A1F1F] hover:bg-[#611616] text-white font-extrabold text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" /> Watch in App
                        </button>

                        {/* Edit & Delete Action Buttons */}
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleEditClick(video)}
                            className="p-1.5 text-[#7D7067] hover:text-[#7A1F1F] hover:bg-[#FDF4F0] rounded-full transition cursor-pointer"
                            title="Edit Video"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(video._id)}
                            className="p-1.5 text-[#7D7067] hover:text-red-600 hover:bg-[#FDF2F2] rounded-full transition cursor-pointer"
                            title="Delete Video"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Open in YouTube Link */}
                      <a
                        href={`https://www.youtube.com/watch?v=${video.youtubeVideoId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-extrabold text-[#7A1F1F] hover:underline flex items-center gap-1.5"
                      >
                        Open in YouTube <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Embedded Video Player Modal (Watch in App) */}
      {selectedVideo && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 shadow-xl space-y-4 border border-[#F2E6DF]">
            <div className="flex items-center justify-between border-b border-[#F2E6DF] pb-3">
              <div>
                <span className="bg-[#FDF4F0] text-[#7A1F1F] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border border-[#F5E0D8] inline-block mb-1">
                  {selectedVideo.subject || 'General'}
                </span>
                <h3 className="font-rounded font-extrabold text-base text-[#33291F]">
                  {selectedVideo.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedVideo(null)}
                className="p-1.5 text-[#7D7067] hover:text-[#33291F] rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black shadow-inner">
              {/^[A-Za-z0-9_-]{11}$/.test(selectedVideo.youtubeVideoId || '') ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${selectedVideo.youtubeVideoId}?autoplay=1`}
                  title={selectedVideo.title}
                  className="w-full h-full border-0"
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-presentation"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-stone-300">
                  Invalid YouTube video identifier
                </div>
              )}
            </div>

            {selectedVideo.description && (
              <p className="text-xs text-[#7D7067] font-medium leading-relaxed pt-1">
                {selectedVideo.description}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Share / Edit Video Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs overflow-y-auto flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-8 shadow-xl space-y-4 sm:space-y-5 border border-[#F2E6DF] my-auto">
            <div className="flex items-center justify-between border-b border-[#F2E6DF] pb-4">
              <h3 className="font-rounded font-extrabold text-lg text-[#33291F] flex items-center gap-2">
                <Tv className="w-5 h-5 text-[#7A1F1F]" />
                {editingVideo ? 'Edit Shared Video' : 'Share YouTube Video'}
              </h3>
              <button
                onClick={() => {
                  setShowModal(false);
                  setEditingVideo(null);
                }}
                className="text-[#7D7067] hover:text-[#33291F] p-1 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3.5 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs font-bold rounded-xl">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                  Video Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Organic Chemistry Crash Course"
                  className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                  Subject / Topic *
                </label>
                <input
                  type="text"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  placeholder="e.g. Chemistry"
                  className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                  YouTube URL or Video ID *
                </label>
                <input
                  type="text"
                  value={formData.youtubeUrl}
                  onChange={handleUrlChange}
                  placeholder="https://www.youtube.com/watch?v=VIDEO_ID"
                  className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                  required
                />
              </div>

              {previewId && (
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold text-[#7D7067] uppercase tracking-wider">
                    Thumbnail Preview
                  </span>
                  <div className="aspect-video max-h-44 w-full bg-[#33291F] rounded-2xl overflow-hidden border border-[#F2E6DF]">
                    <img
                      src={`https://img.youtube.com/vi/${previewId}/hqdefault.jpg`}
                      alt="Thumbnail preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                  Description (Optional)
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief summary or context for students..."
                  rows="2"
                  className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#F2E6DF]">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingVideo(null);
                  }}
                  className="px-5 py-2.5 rounded-xl border border-[#E8DCD5] bg-white text-[#7D7067] hover:text-[#33291F] text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-[#7A1F1F] hover:bg-[#611616] text-white text-xs font-extrabold shadow-sm transition cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingVideo ? 'Update Video' : 'Share Video'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherVideos;
