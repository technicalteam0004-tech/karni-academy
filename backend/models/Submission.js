import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  questionText: { type: String },
  questionType: { type: String },
  options: [{ type: String }],
  correctAnswer: { type: String },
  answerGiven: {
    type: String,
    default: '',
  },
  isCorrect: {
    type: Boolean,
    default: false,
  },
  scoreObtained: {
    type: Number,
    default: 0,
  },
  maxMarks: {
    type: Number,
    default: 1,
  },
  negativeMarks: {
    type: Number,
    default: null,
  },
});

const submissionSchema = new mongoose.Schema(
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
    answers: [answerSchema],
    score: {
      type: Number,
      required: true,
      default: 0,
    },
    totalMarks: {
      type: Number,
      required: true,
      default: 0,
    },
    timeTaken: {
      type: Number, // seconds
      default: 0,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    disqualified: {
      type: Boolean,
      default: false,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: 100,
    },
  },
  { timestamps: true }
);

// Performance & Single-Attempt Integrity Indexes
submissionSchema.index({ quizId: 1, studentId: 1 }, { unique: true });
submissionSchema.index({ quizId: 1, studentId: 1, idempotencyKey: 1 }, { sparse: true });
submissionSchema.index({ studentId: 1, submittedAt: -1 });
submissionSchema.index({ quizId: 1, disqualified: 1, score: -1, timeTaken: 1, submittedAt: 1 });
submissionSchema.index({ disqualified: 1, score: -1, timeTaken: 1, submittedAt: 1 });
submissionSchema.index({ quizId: 1, score: -1, submittedAt: -1 });
submissionSchema.index({ createdAt: -1 });

const Submission = mongoose.model('Submission', submissionSchema);
export default Submission;
