import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { buildAllowedOrigins } from '../config/cors.js';
import { requireJsonContentType, createCsrfMiddleware } from '../middleware/csrfMiddleware.js';
import { setCsrfCookie, CSRF_COOKIE_NAME } from '../utils/cookieHelper.js';

const buildTestApp = () => {
  const allowedOrigins = new Set(['https://karni-academy.vercel.app']);
  const app = express();
  app.use(express.json());
  app.use('/api', requireJsonContentType);
  app.use('/api', createCsrfMiddleware(allowedOrigins));

  app.get('/api/csrf', (req, res) => {
    const csrfToken = setCsrfCookie(req, res);
    res.json({ csrfToken });
  });

  app.post('/api/action', (req, res) => {
    res.json({ ok: true });
  });
  return app;
};

describe('Task 2 — CSRF & CORS Hardening', () => {
  it('excludes localhost from allowedOrigins in production', () => {
    const origEnv = process.env.NODE_ENV;
    const origUrl = process.env.FRONTEND_URL;
    process.env.NODE_ENV = 'production';
    process.env.FRONTEND_URL = 'https://karni-academy.vercel.app';

    const origins = buildAllowedOrigins();
    expect(origins.has('https://karni-academy.vercel.app')).toBe(true);
    expect(origins.has('http://localhost:5173')).toBe(false);

    process.env.NODE_ENV = origEnv;
    process.env.FRONTEND_URL = origUrl;
  });

  it('rejects non-JSON Content-Type (e.g., application/x-www-form-urlencoded)', async () => {
    const app = buildTestApp();
    const res = await request(app)
      .post('/api/action')
      .set('Origin', 'https://karni-academy.vercel.app')
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send('foo=bar');
    expect(res.status).toBe(415);
  });

  it('rejects mutating request from disallowed Origin or missing Origin with cookies', async () => {
    const app = buildTestApp();

    const evilRes = await request(app)
      .post('/api/action')
      .set('Origin', 'https://evil-phishing.example')
      .send({ x: 1 });
    expect(evilRes.status).toBe(403);

    const noOriginWithCookie = await request(app)
      .post('/api/action')
      .set('Cookie', `${CSRF_COOKIE_NAME}=abc`)
      .send({ x: 1 });
    expect(noOriginWithCookie.status).toBe(403);
  });

  it('rejects missing or mismatched X-CSRF-Token and accepts matching double-submit cookie + header', async () => {
    const app = buildTestApp();
    const csrfRes = await request(app).get('/api/csrf');
    const token = csrfRes.body.csrfToken;
    const cookieHeader = `${CSRF_COOKIE_NAME}=${token}`;

    const missingHeader = await request(app)
      .post('/api/action')
      .set('Origin', 'https://karni-academy.vercel.app')
      .set('Cookie', cookieHeader)
      .send({ x: 1 });
    expect(missingHeader.status).toBe(403);

    const mismatchHeader = await request(app)
      .post('/api/action')
      .set('Origin', 'https://karni-academy.vercel.app')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', 'wrong_token_value')
      .send({ x: 1 });
    expect(mismatchHeader.status).toBe(403);

    const validRes = await request(app)
      .post('/api/action')
      .set('Origin', 'https://karni-academy.vercel.app')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', token)
      .send({ x: 1 });
    expect(validRes.status).toBe(200);
    expect(validRes.body.ok).toBe(true);
  });
});
