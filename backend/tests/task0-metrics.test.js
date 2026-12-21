import { describe, it, expect, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import internalRoutes from '../routes/internalRoutes.js';
import { trackInFlightMiddleware } from '../utils/metricsTracker.js';

describe('Task 0 — Internal Runtime Metrics Endpoint', () => {
  afterEach(() => {
    delete process.env.METRICS_KEY;
  });

  it('returns 404 when METRICS_KEY env var is unset', async () => {
    delete process.env.METRICS_KEY;
    const app = express();
    app.use('/api/internal', internalRoutes);

    const res = await request(app).get('/api/internal/metrics');
    expect(res.status).toBe(404);
  });

  it('returns 403 when x-metrics-key does not match METRICS_KEY', async () => {
    process.env.METRICS_KEY = 'super_secret_metrics_key_2026';
    const app = express();
    app.use('/api/internal', internalRoutes);

    const res = await request(app)
      .get('/api/internal/metrics')
      .set('x-metrics-key', 'wrong_key');
    expect(res.status).toBe(403);
  });

  it('returns full process memory, event-loop delay, cache, pool, and restart metrics with valid key', async () => {
    process.env.METRICS_KEY = 'super_secret_metrics_key_2026';
    const app = express();
    app.use(trackInFlightMiddleware);
    app.use('/api/internal', internalRoutes);

    const res = await request(app)
      .get('/api/internal/metrics')
      .set('x-metrics-key', 'super_secret_metrics_key_2026');

    expect(res.status).toBe(200);
    expect(typeof res.body.rss).toBe('number');
    expect(typeof res.body.heapUsed).toBe('number');
    expect(typeof res.body.external).toBe('number');
    expect(typeof res.body.arrayBuffers).toBe('number');
    expect(typeof res.body.eventLoopDelayMs?.mean).toBe('number');
    expect(typeof res.body.eventLoopDelayMs?.p99).toBe('number');
    expect(typeof res.body.eventLoopDelayMs?.max).toBe('number');
    expect(typeof res.body.inFlightRequests).toBe('number');
    expect(typeof res.body.cache?.entries).toBe('number');
    expect(typeof res.body.bcryptQueueLength).toBe('number');
    expect(typeof res.body.mongoosePool?.readyState).toBe('number');
    expect(typeof res.body.uptimeSeconds).toBe('number');
    expect(res.body.restarts).toBeGreaterThanOrEqual(1);
  });
});
