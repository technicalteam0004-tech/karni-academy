import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  Video as VideoIcon,
  Plus,
  Trash2,
  ExternalLink,
  Search,
  ArrowLeft,
  Tv,
  X,
  PlayCircle,
} from 'lucide-react';

const TeacherVideos = () => {
  const navigate = useNavigate();
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);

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

  const fetchVideos = async () => {
    try {
      setLoading(true);
      const res = await api.get('/video/all');
      setVideos(res.data);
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
    return match && match[2].length === 11 ? match[2] : url.trim();
  };

  const handleUrlChange = (e) => {
    const url = e.target.value;
    setFormData({ ...formData, youtubeUrl: url });
    const id = extractYoutubeId(url);
    setPreviewId(id);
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
      const res = await api.post('/video/upload', formData);
      setVideos([res.data, ...videos]);
      setShowModal(false);
      setFormData({ title: '', description: '', youtubeUrl: '', subject: '' });
      setPreviewId('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload video.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this shared video?')) return;
    try {
      await api.delete(`/video/${id}`);
      setVideos(videos.filter((v) => v._id !== id));
    } catch (err) {
      alert('Failed to delete video.');
    }
  };

  const filteredVideos = videos.filter(
    (v) =>
      v.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.subject.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              onClick={() => navigate('/teacher/dashboard')}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#7A7D73] hover:text-[#2B2E27] transition"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </button>
            <h1 className="text-2xl font-medium text-[#2B2E27] flex items-center gap-2">
              <Tv className="w-6 h-6 text-[#6B8058]" /> Video Resource Library
            </h1>
          </div>

          <button
            onClick={() => setShowModal(true)}
            className="btn-sage"
          >
            <Plus className="w-4 h-4" /> Share YouTube Video
          </button>
        </div>

        {/* Filter Bar */}
        <div className="relative max-w-md w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search videos by title or subject..."
            className="pill-input text-xs"
          />
        </div>

        {/* Videos Grid */}
        {loading ? (
          <div className="text-center py-12 text-[#7A7D73]">Loading videos...</div>
        ) : filteredVideos.length === 0 ? (
          <div className="calm-card p-12 text-center space-y-3">
            <VideoIcon className="w-10 h-10 text-[#7A7D73] mx-auto" />
            <p className="text-[#7A7D73] text-sm">No YouTube videos shared yet.</p>
            <button onClick={() => setShowModal(true)} className="btn-sage">
              + Add First Video
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map((video) => (
              <div key={video._id} className="calm-card overflow-hidden flex flex-col group">
                <div className="relative aspect-video bg-[#2B2E27] overflow-hidden">
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-[#2B2E27]/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                    <a
                      href={`https://www.youtube.com/watch?v=${video.youtubeVideoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3 bg-[#6B8058] text-white rounded-full shadow-md hover:scale-110 transition"
                    >
                      <PlayCircle className="w-7 h-7" />
                    </a>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <span className="badge-sage text-[10px]">
                      {video.subject}
                    </span>
                    <h3 className="font-semibold text-[#2B2E27] text-base mt-1 line-clamp-2">
                      {video.title}
                    </h3>
                    {video.description && (
                      <p className="text-xs text-[#7A7D73] mt-1 line-clamp-2">{video.description}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#EAE7DF]">
                    <a
                      href={`https://www.youtube.com/watch?v=${video.youtubeVideoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#6B8058] hover:underline flex items-center gap-1"
                    >
                      Open in YouTube <ExternalLink className="w-3 h-3" />
                    </a>

                    <button
                      onClick={() => handleDelete(video._id)}
                      className="p-1.5 text-[#7A7D73] hover:text-[#9B3C3C] hover:bg-[#FDF2F2] rounded-full transition"
                      title="Delete Video"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Upload Video Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#2B2E27]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F9F7F1] rounded-3xl max-w-lg w-full p-6 shadow-xl space-y-4 border border-[#EAE7DF]">
            <div className="flex items-center justify-between border-b border-[#EAE7DF] pb-3">
              <h3 className="font-bold text-base text-[#2B2E27] flex items-center gap-2">
                <Tv className="w-5 h-5 text-[#6B8058]" /> Share YouTube Video
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-[#7A7D73] hover:text-[#2B2E27] p-1 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs rounded-2xl">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1">
                  Video Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Organic Chemistry Crash Course"
                  className="calm-input text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1">
                  Subject / Topic *
                </label>
                <input
                  type="text"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  placeholder="e.g. Chemistry"
                  className="calm-input text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1">
                  YouTube URL or Video ID *
                </label>
                <input
                  type="text"
                  value={formData.youtubeUrl}
                  onChange={handleUrlChange}
                  placeholder="https://www.youtube.com/watch?v=VIDEO_ID"
                  className="calm-input text-xs"
                  required
                />
              </div>

              {previewId && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-[#7A7D73] uppercase tracking-wider">
                    Thumbnail Preview
                  </span>
                  <div className="aspect-video bg-[#2B2E27] rounded-2xl overflow-hidden border border-[#EAE7DF]">
                    <img
                      src={`https://img.youtube.com/vi/${previewId}/hqdefault.jpg`}
                      alt="Thumbnail preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1">
                  Description (Optional)
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief summary or context for students..."
                  rows="2"
                  className="calm-input text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-sage-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-sage"
                >
                  {submitting ? 'Sharing...' : 'Share Video'}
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
