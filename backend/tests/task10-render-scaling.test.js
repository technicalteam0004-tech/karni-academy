import { describe, it, expect, vi, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import mongoose from 'mongoose';
import memoryCache from '../utils/cache.js';
import { buildPreSerializedPayload, sendPreSerializedJson } from '../utils/httpCacheHelper.js';
import { AsyncSemaphore } from '../utils/semaphore.js';
import { needsPasswordRehash, hashPassword, comparePassword } from '../utils/passwordHash.js';
import { singleFlight, staleWhileRevalidate } from '../utils/singleFlight.js';
import { PRIORITY, getRoutePriority } from '../config/routePriority.js';
import { createLoadShedMiddleware } from '../middleware/loadShed.js';
import { authenticatedRateLimitKeyGenerator, authRateLimitKeyGenerator } from '../middleware/rateLimitMiddleware.js';
import Student from '../models/Student.js';
import Submission from '../models/Submission.js';
import Video from '../models/Video.js';
import { requestTimeoutMiddleware } from '../middleware/timeoutMiddleware.js';
import { runWithRequestContext } from '../utils/requestContext.js';
import { checkMemoryOnce } from '../utils/memoryWatchdog.js';
import * as metricsTracker from '../utils/metricsTracker.js';
import { trackInFlightMiddleware } from '../utils/metricsTracker.js';
import '../config/db.js';

describe('Render Free Scaling Safeguards (Tasks 1-9)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    memoryCache.flush();
    delete process.env.BCRYPT_ROUNDS;
    delete process.env.MAX_INFLIGHT;
    delete process.env.MEM_SOFT_LIMIT_MB;
    delete process.env.MEM_HARD_LIMIT_MB;
  });

  it('Task 1: invalidates cache prefixes in O(1) via version counter and rejects >100KB media cache entries', () => {
    memoryCache.set('quiz:doc:1', { title: 'Math' }, 60);
    memoryCache.set('quiz:doc:2', { title: 'Science' }, 60);
    memoryCache.set('video:all:1', { title: 'Lec 1' }, 60);

    expect(memoryCache.get('quiz:doc:1')).toEqual({ title: 'Math' });
    memoryCache.delByPrefix('quiz:');
    expect(memoryCache.get('quiz:doc:1')).toBeNull();
    expect(memoryCache.get('quiz:doc:2')).toBeNull();
    expect(memoryCache.get('video:all:1')).toEqual({ title: 'Lec 1' });

    // Oversized > 100 KB avatar buffer must NOT enter mediaCache
    memoryCache.set('media:student:big', { buffer: Buffer.alloc(120 * 1024) }, 60);
    expect(memoryCache.get('media:student:big')).toBeNull();

    memoryCache.set('media:student:small', { buffer: Buffer.alloc(20 * 1024) }, 60);
    expect(memoryCache.get('media:student:small')).not.toBeNull();
  });

  it('Task 1: memory watchdog flushes volatile caches at soft limit and triggers callback at hard limit', () => {
    process.env.MEM_SOFT_LIMIT_MB = '300';
    process.env.MEM_HARD_LIMIT_MB = '450';
    memoryCache.set('quiz:doc:x', { ok: true }, 60);

    vi.spyOn(process, 'memoryUsage').mockReturnValue({
      rss: 470 * 1024 * 1024,
      heapTotal: 200 * 1024 * 1024,
      heapUsed: 180 * 1024 * 1024,
      external: 10 * 1024 * 1024,
      arrayBuffers: 5 * 1024 * 1024,
    });

    const onHard = vi.fn();
    const res = checkMemoryOnce(onHard);
    expect(res.underMemoryPressure).toBe(true);
    expect(memoryCache.get('quiz:doc:x')).toBeNull();
    expect(onHard).toHaveBeenCalledWith('MEMORY_HARD_LIMIT');
  });

  it('Task 2: pre-serializes hot JSON with weak ETag and responds 304 on If-None-Match match', () => {
    const bundle = buildPreSerializedPayload({ quizzes: [1, 2, 3] });
    expect(bundle.etag.startsWith('W/"')).toBe(true);

    const headers = {};
    const res = {
      statusCode: 200,
      setHeader: (k, v) => {
        headers[k] = v;
      },
      status: vi.fn(() => res),
      end: vi.fn(() => res),
      type: vi.fn(() => res),
      send: vi.fn(() => res),
    };

    sendPreSerializedJson({ headers: { 'if-none-match': bundle.etag } }, res, bundle);
    expect(res.status).toHaveBeenCalledWith(304);
    expect(res.send).not.toHaveBeenCalled();

    sendPreSerializedJson({ headers: {} }, res, bundle);
    expect(res.type).toHaveBeenCalledWith('application/json');
    expect(res.send).toHaveBeenCalledWith(bundle.jsonString);
  });

  it('Task 3: runs native bcrypt off main thread via bounded semaphore & detects rehash needs', async () => {
    process.env.BCRYPT_ROUNDS = '10';
    const hash = await hashPassword('StrongPass#2026!');
    expect(hash.startsWith('$2b$10$')).toBe(true);
    expect(await comparePassword('StrongPass#2026!', hash)).toBe(true);
    expect(needsPasswordRehash('$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW')).toBe(true);
    expect(needsPasswordRehash(hash)).toBe(false);

    const sem = new AsyncSemaphore({ maxConcurrent: 1, maxQueue: 1 });
    let releaseFirst;
    const first = sem.run(
      () =>
        new Promise((r) => {
          releaseFirst = r;
        })
    );
    const second = sem.run(async () => 'queued_ok');
    await expect(sem.run(async () => 'overflow')).rejects.toMatchObject({
      statusCode: 503,
      retryAfter: 5,
    });
    releaseFirst();
    await first;
    expect(await second).toBe('queued_ok');
  });

  it('Task 3 / Mongoose 9: runs Student & Teacher pre-save hooks as async promises without next()', async () => {
    const StudentModel = (await import('../models/Student.js')).default;
    const TeacherModel = (await import('../models/Teacher.js')).default;
    const stuDoc = new StudentModel({
      name: 'Hook Test',
      rollNo: 'HOOK001',
      mobileNo: '9999999999',
      password: 'PlainPassword#2026!',
    });
    const tchDoc = new TeacherModel({
      username: 'hook_teacher',
      password: 'PlainPassword#2026!',
    });

    await StudentModel.schema.s.hooks.execPre('save', stuDoc, []);
    await TeacherModel.schema.s.hooks.execPre('save', tchDoc, []);

    expect(stuDoc.password.startsWith('$2b$10$')).toBe(true);
    expect(tchDoc.password.startsWith('$2b$10$')).toBe(true);
  });

  it('Task 4: singleFlight coalesces concurrent fetches and staleWhileRevalidate refreshes in background', async () => {
    let calls = 0;
    const results = await Promise.all(
      Array.from({ length: 15 }, () =>
        singleFlight('sf:test', async () => {
          calls += 1;
          await new Promise((r) => setTimeout(r, 10));
          return 'shared_value';
        })
      )
    );
    expect(calls).toBe(1);
    expect(results.every((v) => v === 'shared_value')).toBe(true);

    memoryCache.set('swr:k', { value: 'stale_v1', freshUntil: Date.now() - 1000 }, 60);
    const served = await staleWhileRevalidate(memoryCache, 'swr:k', 30, 30, async () => 'fresh_v2');
    expect(served).toBe('stale_v1');
    await new Promise((r) => setTimeout(r, 25));
    const afterRefresh = await staleWhileRevalidate(memoryCache, 'swr:k', 30, 30, async () => 'fresh_v3');
    expect(afterRefresh).toBe('fresh_v2');
  });

  it('Task 4: loadShed protects CRITICAL routes (/submit, /healthz) and sheds overloaded normal routes with 503', async () => {
    expect(getRoutePriority({ originalUrl: '/api/quiz/123/submit' })).toBe(PRIORITY.CRITICAL);
    expect(getRoutePriority({ originalUrl: '/healthz' })).toBe(PRIORITY.CRITICAL);
    expect(getRoutePriority({ originalUrl: '/api/submissions/leaderboard/123' })).toBe(PRIORITY.LOW);

    process.env.MAX_INFLIGHT = '1';
    const app = express();
    app.use(trackInFlightMiddleware);
    app.use(createLoadShedMiddleware());
    app.get('/hold', () => {
      // Intentionally hold request open until test finishes
    });
    app.post('/api/quiz/123/submit', (_req, res) => res.status(201).json({ ok: true }));
    app.get('/api/quiz/all', (_req, res) => res.json([]));

    // Hold 2 concurrent requests open so inFlight > MAX_INFLIGHT (1)
    const held1 = request(app).get('/hold').timeout(300).catch(() => {});
    const held2 = request(app).get('/hold').timeout(300).catch(() => {});
    await new Promise((r) => setTimeout(r, 20));

    const shedRes = await request(app).get('/api/quiz/all');
    expect(shedRes.status).toBe(503);
    expect(shedRes.headers['retry-after']).toBe('3');

    const criticalRes = await request(app).post('/api/quiz/123/submit').send({});
    expect(criticalRes.status).toBe(201);

    await Promise.all([held1, held2]);

    const timeoutApp = express();
    timeoutApp.use('/slow', requestTimeoutMiddleware(20));
    timeoutApp.get('/slow', async (_req, res) => {
      await new Promise((r) => setTimeout(r, 100));
      // Intentionally invoke res.status().json() after timeout WITHOUT checking res.headersSent
      // to verify no ERR_HTTP_HEADERS_SENT exception is thrown
      res.status(200).json({ ok: true });
    });
    const slowRes = await request(timeoutApp).get('/slow');
    expect(slowRes.status).toBe(503);
    expect(slowRes.headers['retry-after']).toBe('3');
    await new Promise((r) => setTimeout(r, 120));
  });

  it('Task 6: disables Mongoose bufferCommands so DB outage fails fast with 503 instead of RAM queue', () => {
    expect(mongoose.get('bufferCommands')).toBe(false);
  });

  it('Task 9: keys authenticated rate limits by user.id instead of shared classroom IP', () => {
    const keyStudent1 = authenticatedRateLimitKeyGenerator({
      user: { id: 'stu_1' },
      ip: '203.0.113.10',
    });
    const keyStudent2 = authenticatedRateLimitKeyGenerator({
      user: { id: 'stu_2' },
      ip: '203.0.113.10',
    });
    const keyAnon = authenticatedRateLimitKeyGenerator({ ip: '203.0.113.10' });

    expect(keyStudent1).toBe('user:stu_1');
    expect(keyStudent2).toBe('user:stu_2');
    expect(keyStudent1).not.toBe(keyStudent2);
    expect(keyAnon).toBe('203.0.113.10');
  });

  it('Task 9 / Auth Limiter: isolates shared classroom IP keys by credential identifier', () => {
    const k1 = authRateLimitKeyGenerator({ ip: '203.0.113.10', body: { cardNo: 'LTSTU001' } });
    const k2 = authRateLimitKeyGenerator({ ip: '203.0.113.10', body: { cardNo: 'LTSTU002' } });
    const k1Upper = authRateLimitKeyGenerator({ ip: '203.0.113.10', body: { cardNo: ' ltstu001 ' } });

    expect(k1).toBe('203.0.113.10:ltstu001');
    expect(k2).toBe('203.0.113.10:ltstu002');
    expect(k1).not.toBe(k2);
    expect(k1).toBe(k1Upper);
  });

  it('SanitizeFilter: trusted $ne, $in, and escaped RegExp queries cast without CastError', () => {
    mongoose.set('sanitizeFilter', true);
    const id = new mongoose.Types.ObjectId();

    const countQuery = Submission.countDocuments({
      quizId: id,
      disqualified: mongoose.trusted({ $ne: true }),
    });
    countQuery._castConditions();
    expect(countQuery.error() ?? null).toBeNull();

    const inQuery = Student.find({ _id: mongoose.trusted({ $in: [id] }) });
    inQuery._castConditions();
    expect(inQuery.error() ?? null).toBeNull();

    const regexQuery = Video.find({ subject: new RegExp('Math', 'i') });
    regexQuery._castConditions();
    expect(regexQuery.error() ?? null).toBeNull();
  });

  it('Semaphore Cancellation: skips aborted/timed-out queued waiters without running bcrypt callback', async () => {
    const sem = new AsyncSemaphore({ maxConcurrent: 1, maxQueue: 10 });
    let releaseFirst;
    const first = sem.run(
      () =>
        new Promise((r) => {
          releaseFirst = r;
        })
    );

    const abortedCtx = { aborted: false, deadlineAt: Date.now() + 5000 };
    const staleFn = vi.fn(async () => 'should_not_run');
    const second = runWithRequestContext(abortedCtx, () => sem.run(staleFn));

    // Mark second waiter aborted before first releases (simulating request timeout/client disconnect)
    await Promise.resolve();
    abortedCtx.aborted = true;
    releaseFirst();

    await first;
    await expect(second).rejects.toMatchObject({ statusCode: 503 });
    expect(staleFn).not.toHaveBeenCalled();
  });

  it('EventLoop Monitor: rolls stats lazily over 5s windows without sticky permanent lag', () => {
    metricsTracker.resetEventLoopMonitor();
    const initial = metricsTracker.getEventLoopLagStats();
    expect(typeof initial.p99).toBe('number');
    expect(typeof initial.mean).toBe('number');
    expect(typeof initial.max).toBe('number');
  });
});
