import mongoose from 'mongoose';
import { questionSchema } from './Question.js';

const quizSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Quiz title is required'],
      trim: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    timeLimit: {
      type: Number, // in minutes, 0 or null for unlimited
      default: 0,
    },
    totalMarks: {
      type: Number,
      default: 0,
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    deadline: {
      type: Date,
      default: null,
    },
    timerMode: {
      type: String,
      enum: ['whole', 'perQuestion'],
      default: 'whole',
    },
    timePerQuestion: {
      type: Number, // in seconds
      default: 60,
    },
    classGroup: {
      type: String,
      default: 'All',
      trim: true,
    },
    questions: [questionSchema],
  },
  { timestamps: true }
);

const Quiz = mongoose.model('Quiz', quizSchema);
export default Quiz;
