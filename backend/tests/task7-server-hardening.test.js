import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import express from 'express';
import request from 'supertest';
import memoryCache from '../utils/cache.js';
import { requestIdMiddleware, notFoundHandler, errorHandler } from '../middleware/errorMiddleware.js';
import { registerLimiter } from '../middleware/rateLimitMiddleware.js';

describe('Task 7 — Server Hardening, Bounded LRU Cache & Safe Error Handling', () => {
  afterEach(() => {
    memoryCache.flush();
  });

  it('bounds general LRU cache to 500 entries and media cache to 100 entries', () => {
    for (let i = 0; i < 650; i += 1) {
      memoryCache.set(`k:${i}`, { ok: i }, 60);
    }
    for (let i = 0; i < 150; i += 1) {
      memoryCache.set(`media:student:${i}`, { buffer: Buffer.alloc(128) }, 60);
    }
    const stats = memoryCache.stats();
    expect(stats.generalSize).toBeLessThanOrEqual(500);
    expect(stats.mediaSize).toBeLessThanOrEqual(100);
  });

  it('hides internal error messages/stacks on 500 and maps CastError / 11000 / 404 safely', async () => {
    const app = express();
    app.use(requestIdMiddleware);
    app.get('/boom', () => {
      throw new Error('SECRET_MONGO_CONNECTION_STRING_LEAK');
    });
    app.get('/cast', (_req, _res, next) => {
      const e = new Error('Cast failed');
      e.name = 'CastError';
      next(e);
    });
    app.get('/dup', (_req, _res, next) => {
      next(Object.assign(new Error('E11000'), { code: 11000 }));
    });
    app.use(notFoundHandler);
    app.use(errorHandler);

    const boomRes = await request(app).get('/boom');
    expect(boomRes.status).toBe(500);
    expect(boomRes.body.message).toBe('Internal Server Error');
    expect(boomRes.body.requestId).toBeTruthy();
    expect(JSON.stringify(boomRes.body)).not.toContain('SECRET_MONGO');

    const castRes = await request(app).get('/cast');
    expect(castRes.status).toBe(400);

    const dupRes = await request(app).get('/dup');
    expect(dupRes.status).toBe(409);

    const nfRes = await request(app).get('/unknown-endpoint');
    expect(nfRes.status).toBe(404);
  });

  it('registerLimiter counts ALL attempts including 201 successes', async () => {
    const app = express();
    app.post('/reg', registerLimiter, (_req, res) => res.status(201).json({ ok: true }));

    for (let i = 0; i < 5; i += 1) {
      const ok = await request(app).post('/reg');
      expect(ok.status).toBe(201);
    }
    const blocked = await request(app).post('/reg');
    expect(blocked.status).toBe(429);
  });

  it('configures strict security headers including CSP and HSTS in frontend/vercel.json', () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), '../frontend/vercel.json'), 'utf8');
    const parsed = JSON.parse(raw);
    const catchAllRule = parsed.headers?.find((h) => h.source === '/(.*)');
    const assetsRule = parsed.headers?.find((h) => h.source === '/assets/(.*)');
    const byKey = Object.fromEntries((catchAllRule?.headers || []).map((h) => [h.key, h.value]));

    expect(assetsRule?.headers?.[0]?.value).toContain('immutable');
    expect(byKey['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(byKey['Content-Security-Policy']).toContain('https://www.youtube-nocookie.com');
    expect(byKey['X-Frame-Options']).toBe('DENY');
    expect(byKey['X-Content-Type-Options']).toBe('nosniff');
    expect(byKey['Strict-Transport-Security']).toContain('max-age=31536000');
  });
});
