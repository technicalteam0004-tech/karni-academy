import '../config/env.js';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import Quiz from '../models/Quiz.js';
import Attempt from '../models/Attempt.js';
import Submission from '../models/Submission.js';
import Video from '../models/Video.js';
import Achiever from '../models/Achiever.js';
import RefreshToken from '../models/RefreshToken.js';
import AuditLog from '../models/AuditLog.js';

const syncAllIndexes = async () => {
  await connectDB();
  const models = [Student, Teacher, Quiz, Attempt, Submission, Video, Achiever, RefreshToken, AuditLog];
  for (const Model of models) {
    await Model.syncIndexes();
    console.log(`Synced indexes for ${Model.modelName}`);
  }
  await mongoose.disconnect();
};

syncAllIndexes().catch((err) => {
  console.error('Index sync failed:', err.message);
  process.exit(1);
});
