import Video from '../models/Video.js';
import memoryCache from '../utils/cache.js';

// Helper function to extract YouTube Video ID
const extractYoutubeId = (url) => {
  if (!url) return '';
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : url.trim();
};

// @desc    Upload / Share YouTube Video (Teacher)
// @route   POST /api/video/upload
// @access  Teacher
export const uploadVideo = async (req, res) => {
  try {
    const { title, description, youtubeUrl, subject, customThumbnail } = req.body;

    if (!title || !youtubeUrl || !subject) {
      return res.status(400).json({ message: 'Title, YouTube URL, and Subject are required' });
    }

    const videoId = extractYoutubeId(youtubeUrl);
    if (!videoId) {
      return res.status(400).json({ message: 'Invalid YouTube Video URL or Video ID' });
    }

    const thumbnailUrl = customThumbnail || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

    const video = await Video.create({
      teacherId: req.user.id,
      title,
      description: description || '',
      youtubeUrl,
      youtubeVideoId: videoId,
      thumbnailUrl,
      subject,
    });

    memoryCache.delByPrefix('video:');
    memoryCache.del('teacher:dashboard-stats');

    return res.status(201).json(video);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get all videos (Public / Protected for Students & Teachers)
// @route   GET /api/video/all
// @access  Protected
export const getVideos = async (req, res) => {
  try {
    const { subject } = req.query;
    const cacheKey = `video:all:${subject || 'all'}`;
    const cached = memoryCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    let query = {};
    if (subject) {
      query.subject = { $regex: subject, $options: 'i' };
    }

    const videos = await Video.find(query).sort({ createdAt: -1 }).lean();
    memoryCache.set(cacheKey, videos, 60); // 60s TTL
    return res.json(videos);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get video by ID
// @route   GET /api/video/:id
// @access  Protected
export const getVideoById = async (req, res) => {
  try {
    const cacheKey = `video:doc:${req.params.id}`;
    let video = memoryCache.get(cacheKey);
    if (!video) {
      video = await Video.findById(req.params.id).lean();
      if (!video) {
        return res.status(404).json({ message: 'Video not found' });
      }
      memoryCache.set(cacheKey, video, 60);
    }
    return res.json(video);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Update video (Teacher)
// @route   PUT /api/video/:id
// @access  Teacher
export const updateVideo = async (req, res) => {
  try {
    const { title, description, youtubeUrl, subject } = req.body;
    const video = await Video.findById(req.params.id);

    if (!video) {
      return res.status(404).json({ message: 'Video not found' });
    }

    if (title !== undefined) video.title = title;
    if (description !== undefined) video.description = description;
    if (subject !== undefined) video.subject = subject;

    if (youtubeUrl) {
      const videoId = extractYoutubeId(youtubeUrl);
      video.youtubeUrl = youtubeUrl;
      video.youtubeVideoId = videoId;
      video.thumbnailUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
    }

    const updatedVideo = await video.save();
    memoryCache.delByPrefix('video:');
    return res.json(updatedVideo);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Delete video (Teacher)
// @route   DELETE /api/video/:id
// @access  Teacher
export const deleteVideo = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) {
      return res.status(404).json({ message: 'Video not found' });
    }

    await Video.deleteOne({ _id: video._id });
    memoryCache.delByPrefix('video:');
    memoryCache.del('teacher:dashboard-stats');
    return res.json({ message: 'Video deleted successfully' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
