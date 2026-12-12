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

const app = express();

// Trust first proxy (needed on Render/Vercel/Nginx so rate-limit tracks real client IP)
app.set('trust proxy', 1);

// Security HTTP headers
app.use(helmet());

// Performance & Security Middlewares
app.use(compression({
  threshold: 1024, // Compress responses > 1KB
  level: 6, // Balanced compression ratio vs CPU overhead
}));

// API response timing header
app.use((req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    const duration = Math.round((performance.now() - start) * 10) / 10;
    if (process.env.ENABLE_API_TIMING === 'true') {
      res.setHeader('X-Response-Time', `${duration}ms`);
    }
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
app.use('/api/student', studentAuthRoutes);
app.use('/api/teacher', teacherAuthRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/achievers', achieverRoutes);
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
