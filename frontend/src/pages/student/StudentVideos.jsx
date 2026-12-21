import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  Video as VideoIcon,
  Search,
  ArrowLeft,
  ExternalLink,
  X,
  Play,
} from 'lucide-react';
import { SkeletonGrid } from '../../components/Skeleton';
import clientCache from '../../services/clientCache';

const StudentVideos = () => {
  const navigate = useNavigate();
  const [videos, setVideos] = useState(() => clientCache.get('student_videos') || []);
  const [loading, setLoading] = useState(() => !clientCache.has('student_videos'));
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [activeVideo, setActiveVideo] = useState(null);

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    try {
      if (!clientCache.has('student_videos')) {
        setLoading(true);
      }
      const res = await api.get('/video/all');
      const vData = res.data || [];
      setVideos(vData);
      clientCache.set('student_videos', vData);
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
    <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24 md:pb-12">
        
        {/* Page Header */}
        <div className="space-y-1">
          <button
            onClick={() => navigate('/student/dashboard')}
            className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer mb-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <h1 className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#33291F] flex items-center gap-2.5">
            <VideoIcon className="w-6 h-6 text-[#7A1F1F]" /> Study Video Lectures
          </h1>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search lectures by title or topic..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-xs text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition shadow-xs"
            />
          </div>

          {/* Horizontally Scrollable Category Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 scrollbar-none">
            {subjects.map((sub) => (
              <button
                key={sub}
                onClick={() => setSelectedSubject(sub)}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer flex-shrink-0 ${
                  selectedSubject === sub
                    ? 'bg-[#7A1F1F] text-white shadow-sm'
                    : 'bg-white text-[#7D7067] border border-[#F2E6DF] hover:border-[#7A1F1F] hover:text-[#33291F]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        {/* Videos Grid */}
        {loading ? (
          <SkeletonGrid count={3} />
        ) : filteredVideos.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center text-[#7D7067] text-sm border border-[#F2E6DF] shadow-sm">
            No study videos available for this category.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map((video) => (
              <div
                key={video._id}
                className="bg-white rounded-2xl border border-[#F2E6DF] shadow-sm overflow-hidden flex flex-col justify-between group hover:shadow-md transition"
              >
                {/* Thumbnail Preview with Overlay */}
                <div
                  onClick={() => setActiveVideo(video)}
                  className="relative aspect-video bg-stone-900 cursor-pointer overflow-hidden"
                >
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>

                {/* Content & Details */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border border-[#F5E0D8] inline-block">
                      {video.subject}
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

                  {/* Action Row */}
                  <div className="flex items-center gap-2 pt-3 border-t border-[#F2E6DF]">
                    <button
                      onClick={() => setActiveVideo(video)}
                      className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-2.5 px-4 rounded-xl font-bold text-xs flex-1 flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                    >
                      Watch In App
                    </button>

                    <a
                      href={`https://www.youtube.com/watch?v=${video.youtubeVideoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1 py-2 px-3 border border-[#F2E6DF] rounded-xl bg-[#FFFBF8] hover:bg-white transition shrink-0"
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
          <div className="bg-[#33291F] text-white rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl space-y-4 border border-[#4A3D30]">
            <div className="p-4 flex items-center justify-between border-b border-white/10">
              <div>
                <span className="px-2.5 py-0.5 bg-[#7A1F1F] text-white font-extrabold text-[11px] rounded-full uppercase tracking-wider">
                  {activeVideo.subject}
                </span>
                <h3 className="font-extrabold text-base text-white mt-1 line-clamp-1">
                  {activeVideo.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-1.5 text-stone-300 hover:text-white rounded-full transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-video w-full bg-black">
              {/^[A-Za-z0-9_-]{11}$/.test(activeVideo.youtubeVideoId || '') ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeVideoId}?autoplay=1`}
                  title={activeVideo.title}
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

            <div className="p-4 flex items-center justify-between border-t border-white/10 text-xs">
              <p className="text-stone-300 line-clamp-1">{activeVideo.description}</p>
              <a
                href={`https://www.youtube.com/watch?v=${activeVideo.youtubeVideoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white font-bold text-xs py-2 px-4 flex items-center gap-1 whitespace-nowrap rounded-xl transition shadow-xs"
              >
                YouTube App <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default StudentVideos;
