import './config/env.js';

import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import connectDB, { getDbStateLabel, stopDbRetry } from './config/db.js';
import { seedTeacherAccount } from './utils/seedTeacher.js';
import { mongoSanitizeMiddleware } from './middleware/sanitizeMiddleware.js';
import { requestIdMiddleware, notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';
import { globalApiLimiter, writeLimiter } from './middleware/rateLimitMiddleware.js';
import { createLoadShedMiddleware } from './middleware/loadShed.js';
import { requestTimeoutMiddleware } from './middleware/timeoutMiddleware.js';
import { createHttpLogger, logger } from './utils/logger.js';
import { auditAuthzFailuresMiddleware } from './utils/auditLogger.js';
import { trackInFlightMiddleware, getProcessStartCount, getInFlightCount } from './utils/metricsTracker.js';
import { startMemoryWatchdog, stopMemoryWatchdog } from './utils/memoryWatchdog.js';
import { buildAllowedOrigins } from './config/cors.js';
import { requireJsonContentType, createCsrfMiddleware } from './middleware/csrfMiddleware.js';

import internalRoutes from './routes/internalRoutes.js';
import studentAuthRoutes from './routes/studentAuthRoutes.js';
import teacherAuthRoutes from './routes/teacherAuthRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import submissionRoutes from './routes/submissionRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import achieverRoutes from './routes/achieverRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import authRoutes from './routes/authRoutes.js';

/**
 * NOTE ON CLUSTERING / PM2:
 * Do NOT run Node cluster mode or PM2 multi-worker mode on Render Free (0.1 CPU / 512 MB RAM).
 * Spawning multiple workers multiplies baseline V8 heap (~60-90 MB per process) risking immediate
 * OOM kills while providing zero throughput gain on 10% of one shared CPU core.
 * `--max-old-space-size=300` leaves ~212 MB for native Buffers, sharp, OpenSSL, and Mongo driver.
 */

const bootStartedAt = Date.now();
let bootMs = 0;
let isShuttingDown = false;

mongoose.set('sanitizeFilter', true);

const app = express();
app.disable('x-powered-by');
app.use(requestIdMiddleware);
app.use(trackInFlightMiddleware);

// Shutdown connection drain header
app.use((req, res, next) => {
  if (isShuttingDown) {
    res.setHeader('Connection', 'close');
    res.setHeader('Retry-After', '5');
    return res.status(503).json({ message: 'Server is restarting. Please retry shortly.' });
  }
  return next();
});

// Set TRUST_PROXY_HOPS to exact reverse-proxy hop count in front of Express (e.g. 1 on Render, 2 behind Cloudflare+Render)
const trustProxyHops = Number.isInteger(Number(process.env.TRUST_PROXY_HOPS))
  ? Number(process.env.TRUST_PROXY_HOPS)
  : 1;
app.set('trust proxy', trustProxyHops);

// Strict API security headers via Helmet
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
    hsts: { maxAge: 15552000, includeSubDomains: true },
    crossOriginResourcePolicy: {
      policy: process.env.SAME_ORIGIN_PROXY === 'true' ? 'same-origin' : 'cross-origin',
    },
  })
);

// Fast low-CPU compression (level 1 by default; 0 disables) skipping already-compressed binary assets
const compressionLevel = Number(process.env.COMPRESSION_LEVEL ?? 1);
if (compressionLevel > 0) {
  app.use(
    compression({
      threshold: 1024,
      level: Math.min(9, Math.max(1, compressionLevel)),
      filter: (req, res) => {
        if (req.path.startsWith('/api/media/')) return false;
        const type = String(res.getHeader('Content-Type') || '').toLowerCase();
        if (type.startsWith('image/') || type.startsWith('video/') || type.startsWith('audio/')) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );
}

// Strict CORS allow-list (no localhost origins in production)
const allowedOrigins = buildAllowedOrigins();
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      const corsError = new Error('Origin not allowed by CORS');
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
    exposedHeaders: ['X-Total-Count', 'X-Total-Pages', 'X-Page', 'X-Limit'],
  })
);

// Tiny fast health & readiness probes mounted BEFORE load shedding and DB checks
app.get('/', (_req, res) => {
  res.json({ status: 'ok' });
});
app.get('/healthz', (_req, res) => {
  res.json({ status: 'ok', db: getDbStateLabel(), bootMs });
});
app.get('/readyz', (_req, res) => {
  if (mongoose.connection.readyState === 1) {
    return res.json({ status: 'ready' });
  }
  res.setHeader('Retry-After', '5');
  return res.status(503).json({ status: 'not_ready', db: getDbStateLabel() });
});

// Structured HTTP logging (warn+ and >= 750ms in production) + 401/403 audit hook
app.use(createHttpLogger());
app.use(auditAuthzFailuresMiddleware);

// Load shedding + per-route unified timeout (15s default, 25s on /submit & /login) BEFORE API routes
app.use(createLoadShedMiddleware());
app.use('/api', requestTimeoutMiddleware());

// Fail fast with 503 Retry-After when MongoDB is disconnected (`bufferCommands: false` avoids RAM queueing)
app.use('/api', (req, res, next) => {
  if (
    req.path === '/internal/metrics' ||
    req.path === '/auth/csrf' ||
    mongoose.connection.readyState === 1
  ) {
    return next();
  }
  res.setHeader('Retry-After', '5');
  return res.status(503).json({
    message: 'Database is connecting. Please try again in a few seconds.',
  });
});

// Route-specific body limit ONLY on avatar upload endpoints; 100kb globally
const avatarBodyLimit = process.env.AVATAR_BODY_LIMIT || '3mb';
const imageUploadJsonParser = express.json({ limit: avatarBodyLimit });
const defaultJsonParser = express.json({ limit: '100kb' });

app.use('/api/student/profile', imageUploadJsonParser);
app.use('/api/teacher/profile', imageUploadJsonParser);
app.use('/api/achievers', imageUploadJsonParser);
app.use(defaultJsonParser);

app.use(mongoSanitizeMiddleware);
app.use('/api', globalApiLimiter);
app.use('/api', writeLimiter);
app.use('/api', requireJsonContentType);
app.use('/api', createCsrfMiddleware(allowedOrigins));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/student', studentAuthRoutes);
app.use('/api/teacher', teacherAuthRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/achievers', achieverRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/internal', internalRoutes);
app.use('/api', submissionRoutes);

// 404 & safe central error handling middleware
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
const httpServer = app.listen(PORT, () => {
  bootMs = Date.now() - bootStartedAt;
  logger.warn(
    { mode: process.env.NODE_ENV || 'development', port: PORT, bootMs, restarts: getProcessStartCount() },
    'server_started'
  );
});

// Keep Node HTTP requestTimeout comfortably above per-route 25s timeout so Express
// sends structured 503 Retry-After JSON instead of dropping TCP sockets with ECONNRESET.
httpServer.requestTimeout = 35_000;
httpServer.keepAliveTimeout = 65_000;
httpServer.headersTimeout = 66_000;

// Connect Database asynchronously (non-blocking boot so /healthz answers in <5ms during cold start)
connectDB(() => seedTeacherAccount());

let shutdownPromise = null;
const gracefulShutdown = (signal, exitCode = 0) => {
  if (shutdownPromise) {
    logger.error({ signal }, 'forced_exit_on_second_signal');
    process.exit(1);
  }
  isShuttingDown = true;
  stopMemoryWatchdog();
  stopDbRetry();
  logger.warn({ signal, inFlight: getInFlightCount() }, 'graceful_shutdown_started');

  const forceTimer = setTimeout(() => {
    logger.error('graceful_shutdown_hard_deadline_reached');
    process.exit(1);
  }, 25_000);
  forceTimer.unref();

  shutdownPromise = new Promise((resolve) => {
    httpServer.close(() => resolve());
    // Wait up to 20s for active requests/submissions to drain cleanly
    const drainDeadline = setTimeout(resolve, 20_000);
    drainDeadline.unref();
  })
    .then(async () => {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect().catch(() => {});
      }
    })
    .finally(() => {
      clearTimeout(forceTimer);
      if (typeof logger.flush === 'function') {
        logger.flush();
      }
      process.exit(exitCode);
    });
};

startMemoryWatchdog(() => gracefulShutdown('MEMORY_HARD_LIMIT', 1));

process.on('SIGTERM', () => gracefulShutdown('SIGTERM', 0));
process.on('SIGINT', () => gracefulShutdown('SIGINT', 0));
process.on('unhandledRejection', (reason) => {
  logger.error({ errMessage: reason?.message || String(reason) }, 'unhandled_rejection');
  gracefulShutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (err) => {
  logger.error({ errName: err?.name, errMessage: err?.message }, 'uncaught_exception');
  gracefulShutdown('uncaughtException', 1);
});
