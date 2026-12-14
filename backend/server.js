import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import connectDB from './config/db.js';
import { seedTeacherAccount } from './utils/seedTeacher.js';

import studentAuthRoutes from './routes/studentAuthRoutes.js';
import teacherAuthRoutes from './routes/teacherAuthRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import submissionRoutes from './routes/submissionRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import achieverRoutes from './routes/achieverRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import authRoutes from './routes/authRoutes.js';

const app = express();

// Trust first proxy (needed on Render/Vercel/Nginx so rate-limit tracks real client IP)
app.set('trust proxy', 1);

// Security HTTP headers (allow cross-origin <img> loading for /api/media/*)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Performance & Security Middlewares
app.use(compression({
  threshold: 1024, // Compress responses > 1KB
  level: 6, // Balanced compression ratio vs CPU overhead
}));

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  gray: '\x1b[90m',
  red: '\x1b[31m',
  brightRed: '\x1b[91m',
  green: '\x1b[32m',
  brightGreen: '\x1b[92m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  brightBlue: '\x1b[94m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  brightCyan: '\x1b[96m',
  white: '\x1b[97m',
};

const getMethodColor = (method) => {
  switch (method) {
    case 'GET':
      return ANSI.cyan;
    case 'POST':
      return ANSI.brightGreen;
    case 'PUT':
    case 'PATCH':
      return ANSI.yellow;
    case 'DELETE':
      return ANSI.brightRed;
    default:
      return ANSI.white;
  }
};

const getStatusColor = (status) => {
  if (status >= 500) return ANSI.brightRed;
  if (status >= 400) return ANSI.yellow;
  if (status >= 300) return ANSI.cyan;
  return ANSI.brightGreen;
};

const getLatencyColor = (ms) => {
  if (ms >= 300) return ANSI.brightRed;
  if (ms >= 100) return ANSI.yellow;
  return ANSI.green;
};

const getUserColor = (req) => {
  if (req.user?.role === 'teacher') return ANSI.brightBlue;
  if (req.user?.role === 'student') return ANSI.brightCyan;
  if (req.body?.username || req.body?.cardNo || req.body?.rollNo) return ANSI.yellow;
  return ANSI.gray;
};

const getClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) ||
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown';
  return rawIp.replace(/^::ffff:/, '');
};

const getRequestUserLabel = (req) => {
  if (req.user) {
    const displayName = req.user.username || req.user.name || req.user.id || 'Authenticated User';
    const cardTag = req.user.cardNo || req.user.rollNo ? ` [${req.user.cardNo || req.user.rollNo}]` : '';
    return `${displayName}${cardTag} (${req.user.role || 'user'})`;
  }
  if (req.body?.username) return `${req.body.username} (login-attempt)`;
  if (req.body?.cardNo || req.body?.rollNo) return `Card ${req.body.cardNo || req.body.rollNo} (login-attempt)`;
  return 'Guest';
};

// Backend terminal request logger (Aligned layout + color-coded IP, Latency, User, Method, Status)
app.use((req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    const durationNum = Math.round((performance.now() - start) * 10) / 10;
    const durationStr = `${durationNum.toFixed(1)} ms`.padStart(8);
    const ip = getClientIp(req).padEnd(15);
    const userLabel = getRequestUserLabel(req).padEnd(28);
    const methodLabel = req.method.padEnd(6);
    const statusStr = String(res.statusCode);
    const timeStr = new Date().toLocaleTimeString('en-GB', { hour12: false });

    const methodColored = `${ANSI.bold}${getMethodColor(req.method)}${methodLabel}${ANSI.reset}`;
    const statusColored = `${ANSI.bold}${getStatusColor(res.statusCode)}${statusStr}${ANSI.reset}`;
    const latencyColored = `${getLatencyColor(durationNum)}${durationStr}${ANSI.reset}`;
    const ipColored = `${ANSI.magenta}${ip}${ANSI.reset}`;
    const userColored = `${getUserColor(req)}${userLabel}${ANSI.reset}`;
    const routeColored = `${ANSI.bold}${ANSI.white}${req.originalUrl}${ANSI.reset}`;
    const sep = `${ANSI.gray}│${ANSI.reset}`;

    console.log(
      `${ANSI.gray}[${timeStr}]${ANSI.reset} ${methodColored} ${statusColored} ${latencyColored} ${sep} ${ANSI.gray}IP:${ANSI.reset} ${ipColored} ${sep} ${ANSI.gray}User:${ANSI.reset} ${userColored} ${sep} ${routeColored}`
    );
  });
  next();
});

// Strict CORS allow-list
const configuredOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  ...configuredOrigins,
]);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server / health checks with no Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      const corsError = new Error(`CORS blocked request from origin: ${origin}`);
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/student', studentAuthRoutes);
app.use('/api/teacher', teacherAuthRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/achievers', achieverRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api', submissionRoutes);

// Health check endpoint
app.get('/', (req, res) => {
  res.json({ status: 'API is running', timestamp: new Date() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  if (status >= 500) {
    console.error(err.stack);
  }
  res.status(status).json({ message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;

// Connect Database & Seed default teacher, then start server
connectDB().then(() => {
  seedTeacherAccount();
  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
});
