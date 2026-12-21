import mongoose from 'mongoose';

const achieverSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
    },
    rollNo: {
      type: String,
      trim: true,
      default: '',
    },
    className: {
      type: String,
      trim: true,
      default: 'Class 10',
    },
    title: {
      type: String,
      trim: true,
      default: '',
    },
    quizOrEvent: {
      type: String,
      trim: true,
      default: 'General Quiz',
    },
    scoreOrBadge: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    profilePicUrl: {
      type: String,
      default: '',
    },
    profilePicPublicId: {
      type: String,
      default: '',
    },
    passingYear: {
      type: String,
      trim: true,
      default: '',
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
    },
    featured: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Performance Indexes
achieverSchema.index({ createdAt: -1 });
achieverSchema.index({ studentId: 1 });
achieverSchema.index({ featured: 1, createdAt: -1 });

const Achiever = mongoose.model('Achiever', achieverSchema);
export default Achiever;
