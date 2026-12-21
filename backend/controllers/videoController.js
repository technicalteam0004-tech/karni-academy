import crypto from 'crypto';
import Video from '../models/Video.js';
import memoryCache from '../utils/cache.js';
import { staleWhileRevalidate } from '../utils/singleFlight.js';
import { buildPreSerializedPayload, sendPreSerializedJson } from '../utils/httpCacheHelper.js';
import { parsePagination, setPaginationHeaders } from '../utils/paginationHelper.js';
import { recordAuditEvent } from '../utils/auditLogger.js';

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

// Strict YouTube URL parser: host allow-list + 11-char ID verification (no raw fallback)
export const extractYoutubeId = (rawUrl) => {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return '';
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return '';

  let candidate = '';
  if (host === 'youtu.be') {
    candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
  } else if (parsed.pathname === '/watch') {
    candidate = parsed.searchParams.get('v') || '';
  } else {
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
      candidate = parts[1];
    }
  }

  return YOUTUBE_ID_RE.test(candidate) ? candidate : '';
};

const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Upload / Share YouTube Video (Teacher)
// @route   POST /api/video/upload
// @access  Teacher
export const uploadVideo = async (req, res, next) => {
  try {
    const { title, description, youtubeUrl, subject } = req.body;

    if (!title || !youtubeUrl || !subject) {
      return res.status(400).json({ message: 'Title, YouTube URL, and Subject are required' });
    }

    const videoId = extractYoutubeId(youtubeUrl);
    if (!videoId) {
      return res.status(400).json({ message: 'Invalid YouTube URL. Only youtube.com or youtu.be video links are accepted.' });
    }

    // Always construct thumbnailUrl server-side from verified videoId
    const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

    const video = await Video.create({
      teacherId: req.user.id,
      title,
      description: description || '',
      youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
      youtubeVideoId: videoId,
      thumbnailUrl,
      subject,
    });

    memoryCache.delByPrefix('video:');
    memoryCache.delByPrefix('teacher:');
    memoryCache.delByPrefix('home:');
    await recordAuditEvent({ req, action: 'video_uploaded', targetType: 'video', targetId: video._id, outcome: 'success' });

    return res.status(201).json(video);
  } catch (error) {
    return next(error);
  }
};

// @desc    Get all videos (Public / Protected for Students & Teachers)
// @route   GET /api/video/all
// @access  Protected
export const getVideos = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 100, 100);
    const rawSubject = typeof req.query.subject === 'string' ? req.query.subject.trim().slice(0, 50) : '';
    const cacheHash = rawSubject
      ? crypto.createHash('sha256').update(rawSubject.toLowerCase()).digest('hex').slice(0, 16)
      : 'all';
    const cacheKey = `video:all:${cacheHash}:p${page}:l${limit}`;

    const cached = await staleWhileRevalidate(memoryCache, cacheKey, 30, 30, async () => {
      const query = {};
      if (rawSubject) {
        query.subject = new RegExp(escapeRegExp(rawSubject), 'i');
      }

      const [videos, total] = await Promise.all([
        Video.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).maxTimeMS(8000).lean(),
        Video.countDocuments(query),
      ]);
      return {
        total,
        serialized: buildPreSerializedPayload(videos),
      };
    });

    setPaginationHeaders(res, { page, limit, total: cached.total });
    return sendPreSerializedJson(req, res, cached.serialized, {
      cacheControl: 'private, max-age=15',
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get video by ID
// @route   GET /api/video/:id
// @access  Protected
export const getVideoById = async (req, res, next) => {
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
    return next(error);
  }
};

// @desc    Update video (Teacher)
// @route   PUT /api/video/:id
// @access  Teacher
export const updateVideo = async (req, res, next) => {
  try {
    const { title, description, youtubeUrl, subject } = req.body;
    const video = await Video.findById(req.params.id);

    if (!video || (!req.user.isAdmin && String(video.teacherId || '') !== String(req.user.id))) {
      return res.status(404).json({ message: 'Video not found' });
    }

    if (title !== undefined) video.title = title;
    if (description !== undefined) video.description = description;
    if (subject !== undefined) video.subject = subject;

    if (youtubeUrl) {
      const videoId = extractYoutubeId(youtubeUrl);
      if (!videoId) {
        return res.status(400).json({ message: 'Invalid YouTube URL. Only youtube.com or youtu.be video links are accepted.' });
      }
      video.youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;
      video.youtubeVideoId = videoId;
      video.thumbnailUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
    }

    const updatedVideo = await video.save();
    memoryCache.delByPrefix('video:');
    memoryCache.delByPrefix('home:');
    await recordAuditEvent({ req, action: 'video_updated', targetType: 'video', targetId: updatedVideo._id, outcome: 'success' });
    return res.json(updatedVideo);
  } catch (error) {
    return next(error);
  }
};

// @desc    Delete video (Teacher)
// @route   DELETE /api/video/:id
// @access  Teacher
export const deleteVideo = async (req, res, next) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video || (!req.user.isAdmin && String(video.teacherId || '') !== String(req.user.id))) {
      return res.status(404).json({ message: 'Video not found' });
    }

    await Video.deleteOne({ _id: video._id });
    memoryCache.delByPrefix('video:');
    memoryCache.delByPrefix('teacher:');
    memoryCache.delByPrefix('home:');
    await recordAuditEvent({ req, action: 'video_deleted', targetType: 'video', targetId: video._id, outcome: 'success' });
    return res.json({ message: 'Video deleted successfully' });
  } catch (error) {
    return next(error);
  }
};
