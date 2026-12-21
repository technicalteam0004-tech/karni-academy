import express from 'express';
import mongoose from 'mongoose';
import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';
import Achiever from '../models/Achiever.js';
import memoryCache from '../utils/cache.js';
import { parseDataUrlImage } from '../utils/mediaHelper.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

const MODEL_BY_TYPE = {
  teacher: Teacher,
  student: Student,
  achiever: Achiever,
};

// @desc    Serve cached profile/achiever binary image with strict security headers
// @route   GET /api/media/:type/:id
// @access  Protected
router.get('/:type/:id', protect, async (req, res) => {
  try {
    const { type, id } = req.params;
    const Model = MODEL_BY_TYPE[type];
    if (!Model || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).end();
    }

    const cacheKey = `media:${type}:${id}`;
    let media = memoryCache.get(cacheKey);

    if (!media) {
      const doc = await Model.findById(id).select('profilePicUrl updatedAt').lean();
      if (!doc || !doc.profilePicUrl || !doc.profilePicUrl.startsWith('data:image/')) {
        return res.status(404).end();
      }

      const parsed = parseDataUrlImage(doc.profilePicUrl);
      if (!parsed) {
        return res.status(404).end();
      }

      const etag = `"${id}-${doc.updatedAt ? new Date(doc.updatedAt).getTime() : parsed.buffer.length}"`;
      media = { ...parsed, etag };
      memoryCache.set(cacheKey, media, 300); // 5 min in-memory cache
    }

    if (req.headers['if-none-match'] === media.etag) {
      return res.status(304).end();
    }

    res.setHeader('Content-Type', media.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline; filename="avatar"');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('ETag', media.etag);
    return res.send(media.buffer);
  } catch {
    return res.status(500).end();
  }
});

export default router;
