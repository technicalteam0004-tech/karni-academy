import crypto from 'crypto';
import express from 'express';
import { collectRuntimeMetrics } from '../utils/metricsTracker.js';

const router = express.Router();

const timingSafeKeyMatch = (provided, expected) => {
  if (typeof provided !== 'string' || typeof expected !== 'string' || !expected) {
    return false;
  }
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    crypto.timingSafeEqual(b, b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
};

// @desc    Protected internal runtime metrics (disabled when METRICS_KEY unset)
// @route   GET /api/internal/metrics
// @access  Metrics key header only
router.get('/metrics', (req, res) => {
  const configuredKey = process.env.METRICS_KEY;
  if (!configuredKey) {
    return res.status(404).json({ message: 'Endpoint not found' });
  }

  const headerKey = req.get('x-metrics-key') || '';
  if (!timingSafeKeyMatch(headerKey, configuredKey)) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  return res.json(collectRuntimeMetrics());
});

export default router;
