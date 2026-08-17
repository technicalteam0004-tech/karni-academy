import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  Video as VideoIcon,
  Search,
  ArrowLeft,
  ExternalLink,
  PlayCircle,
  X,
} from 'lucide-react';

const StudentVideos = () => {
  const navigate = useNavigate();
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [activeVideo, setActiveVideo] = useState(null);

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

  const subjects = ['All', ...new Set(videos.map((v) => v.subject))];

  const filteredVideos = videos.filter((v) => {
    const matchesSearch =
      v.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = selectedSubject === 'All' || v.subject === selectedSubject;
    return matchesSearch && matchesSubject;
  });

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="space-y-1">
          <button
            onClick={() => navigate('/student/dashboard')}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#7A7D73] hover:text-[#2B2E27] transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <h1 className="text-2xl font-medium text-[#2B2E27] flex items-center gap-2">
            <VideoIcon className="w-6 h-6 text-[#6B8058]" /> Study Video Lectures
          </h1>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search lectures by title or topic..."
              className="pill-input text-xs"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {subjects.map((sub) => (
              <button
                key={sub}
                onClick={() => setSelectedSubject(sub)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  selectedSubject === sub
                    ? 'bg-[#6B8058] text-white shadow-sm'
                    : 'bg-[#F9F7F1] text-[#7A7D73] border border-[#EAE7DF] hover:bg-[#E4E7DD]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        {/* Videos Grid */}
        {loading ? (
          <div className="text-center py-12 text-[#7A7D73]">Loading study videos...</div>
        ) : filteredVideos.length === 0 ? (
          <div className="calm-card p-12 text-center text-[#7A7D73] text-sm">
            No study videos available for this category.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map((video) => (
              <div key={video._id} className="calm-card overflow-hidden flex flex-col group">
                <div
                  onClick={() => setActiveVideo(video)}
                  className="relative aspect-video bg-[#2B2E27] cursor-pointer overflow-hidden"
                >
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-[#2B2E27]/30 flex items-center justify-center opacity-90 group-hover:opacity-100 transition">
                    <div className="p-3 bg-[#6B8058] text-white rounded-full shadow-md group-hover:scale-110 transition">
                      <PlayCircle className="w-7 h-7" />
                    </div>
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
                    <button
                      onClick={() => setActiveVideo(video)}
                      className="btn-sage py-1.5 px-3 text-xs"
                    >
                      Watch In App
                    </button>

                    <a
                      href={`https://www.youtube.com/watch?v=${video.youtubeVideoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#6B8058] hover:underline flex items-center gap-1"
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

      {/* Embedded YouTube Player Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-[#2B2E27]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#2B2E27] text-white rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl space-y-4">
            <div className="p-4 flex items-center justify-between border-b border-[#7A7D73]/30">
              <div>
                <span className="px-2.5 py-0.5 bg-white/10 text-slate-200 font-semibold text-xs rounded-full">
                  {activeVideo.subject}
                </span>
                <h3 className="font-bold text-base text-white mt-1 line-clamp-1">
                  {activeVideo.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${activeVideo.youtubeVideoId}?autoplay=1`}
                title={activeVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              ></iframe>
            </div>

            <div className="p-4 flex items-center justify-between border-t border-[#7A7D73]/30 text-xs">
              <p className="text-slate-300 line-clamp-1">{activeVideo.description}</p>
              <a
                href={`https://www.youtube.com/watch?v=${activeVideo.youtubeVideoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-sage text-xs py-1.5 px-3 flex items-center gap-1 whitespace-nowrap"
              >
                Open in YouTube App <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentVideos;
