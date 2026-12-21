import mongoose from 'mongoose';

const attemptSchema = new mongoose.Schema(
  {
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    startedAt: {
      type: Date,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'disqualified'],
      default: 'in_progress',
    },
    violationsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

// Enforce single attempt per student per quiz
attemptSchema.index({ quizId: 1, studentId: 1 }, { unique: true });

const Attempt = mongoose.model('Attempt', attemptSchema);
export default Attempt;
