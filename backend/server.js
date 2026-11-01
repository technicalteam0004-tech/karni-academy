import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import compression from 'compression';
import connectDB from './config/db.js';
import { seedTeacherAccount } from './utils/seedTeacher.js';

import studentAuthRoutes from './routes/studentAuthRoutes.js';
import teacherAuthRoutes from './routes/teacherAuthRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import submissionRoutes from './routes/submissionRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import achieverRoutes from './routes/achieverRoutes.js';

const app = express();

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

app.use(cors());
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
  console.error(err.stack);
  res.status(500).json({ message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;

// Connect Database & Seed default teacher, then start server
connectDB().then(() => {
  seedTeacherAccount();
  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
});
