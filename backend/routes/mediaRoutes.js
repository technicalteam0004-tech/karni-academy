import express from 'express';
import mongoose from 'mongoose';
import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';
import Achiever from '../models/Achiever.js';
import memoryCache from '../utils/cache.js';
import { parseDataUrlImage } from '../utils/mediaHelper.js';

const router = express.Router();

const MODEL_BY_TYPE = {
  teacher: Teacher,
  student: Student,
  achiever: Achiever,
};

// @desc    Serve cached profile/achiever image binary instead of bloating JSON payloads
// @route   GET /api/media/:type/:id
// @access  Public (unguessable Mongo ObjectId, browser-cached)
router.get('/:type/:id', async (req, res) => {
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
      if (!doc || !doc.profilePicUrl) {
        return res.status(404).end();
      }

      if (!doc.profilePicUrl.startsWith('data:image/')) {
        return res.redirect(doc.profilePicUrl);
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
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', media.etag);
    return res.send(media.buffer);
  } catch (error) {
    return res.status(500).end();
  }
});

export default router;
