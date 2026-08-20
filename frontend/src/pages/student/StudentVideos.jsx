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
  Play,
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

  const mockVideos = [
    {
      _id: 'm1',
      title: 'Introduction to Calculus',
      subject: 'Math',
      description: 'Comprehensive guide to derivatives and limit fundamentals.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&q=80',
      youtubeVideoId: 'dQw4w9WgXcQ',
      teacher: 'Prof. Sharma',
    },
    {
      _id: 'm2',
      title: "Newton's Laws Explained",
      subject: 'Physics',
      description: 'Understanding force, acceleration, and inertia principles.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=600&q=80',
      youtubeVideoId: 'dQw4w9WgXcQ',
      teacher: 'Dr. Patel',
    },
    {
      _id: 'm3',
      title: 'Chemical Bonding Basics',
      subject: 'Chemistry',
      description: 'Ionic vs Covalent bonds with clear visual diagrams.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1507668077129-56e32842fceb?w=600&q=80',
      youtubeVideoId: 'dQw4w9WgXcQ',
      teacher: 'Ms. Gupta',
    },
  ];

  const displayVideos = videos.length > 0 ? videos : mockVideos;

  const subjects = ['All', ...new Set(displayVideos.map((v) => v.subject))];

  const filteredVideos = displayVideos.filter((v) => {
    const matchesSearch =
      v.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (v.description || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = selectedSubject === 'All' || v.subject === selectedSubject;
    return matchesSearch && matchesSubject;
  });

  return (
    <div className="min-h-screen bg-[#FFF8F3] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 pb-24 md:pb-12">
        {/* Header */}
        <div className="space-y-1">
          <button
            onClick={() => navigate('/student/dashboard')}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#8C7E72] hover:text-[#33291F] transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <h1 className="font-rounded text-2xl font-bold text-[#33291F] flex items-center gap-2 mt-1">
            <VideoIcon className="w-6 h-6 text-[#D9762F]" /> Study Video Lectures
          </h1>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C7E72]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search lectures by title or topic..."
              className="warm-input text-xs pl-9 py-2.5"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {subjects.map((sub) => (
              <button
                key={sub}
                onClick={() => setSelectedSubject(sub)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  selectedSubject === sub
                    ? 'bg-[#D9762F] text-white shadow-sm'
                    : 'bg-white text-[#8C7E72] border border-[#F5EBE1] hover:bg-[#FFEFE4]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        {/* Videos Grid */}
        {loading ? (
          <div className="text-center py-12 text-[#8C7E72]">Loading study videos...</div>
        ) : filteredVideos.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center text-[#8C7E72] text-sm border border-[#F5EBE1] shadow-sm">
            No study videos available for this category.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map((video) => (
              <div key={video._id} className="bg-white rounded-3xl overflow-hidden border border-[#F5EBE1] shadow-sm flex flex-col group hover:shadow-md transition">
                <div
                  onClick={() => setActiveVideo(video)}
                  className="relative aspect-video bg-slate-900 cursor-pointer overflow-hidden"
                >
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-[#D9762F]/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1">
                    <span className="px-3 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFEFE4] text-[#D9762F]">
                      {video.subject}
                    </span>
                    <h3 className="font-bold text-[#33291F] text-base mt-1 line-clamp-1">
                      {video.title}
                    </h3>
                    <p className="text-xs text-[#8C7E72] line-clamp-2">{video.description}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#F5EBE1]">
                    <button
                      onClick={() => setActiveVideo(video)}
                      className="btn-marigold py-2 px-4 text-xs font-semibold rounded-2xl w-auto"
                    >
                      Watch In App
                    </button>

                    <a
                      href={`https://www.youtube.com/watch?v=${video.youtubeVideoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#D9762F] hover:underline flex items-center gap-1"
                    >
                      Open YouTube <ExternalLink className="w-3.5 h-3.5" />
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
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#2B2E27] text-white rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl space-y-4">
            <div className="p-4 flex items-center justify-between border-b border-white/10">
              <div>
                <span className="px-2.5 py-0.5 bg-white/10 text-amber-100 font-semibold text-xs rounded-full">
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

            <div className="p-4 flex items-center justify-between border-t border-white/10 text-xs">
              <p className="text-slate-300 line-clamp-1">{activeVideo.description}</p>
              <a
                href={`https://www.youtube.com/watch?v=${activeVideo.youtubeVideoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-marigold text-xs py-2 px-4 flex items-center gap-1 whitespace-nowrap rounded-xl"
              >
                YouTube App <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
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

export default StudentVideos;

