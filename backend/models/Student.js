import mongoose from 'mongoose';
import { hashPassword, comparePassword } from '../utils/passwordHash.js';

const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
    },
    cardNo: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    rollNo: {
      type: String,
      required: [true, 'Card number is required'],
      unique: true,
      trim: true,
    },
    mobileNo: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
    },
    className: {
      type: String,
      default: 'Class 10',
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 8,
      select: false,
    },
    role: {
      type: String,
      enum: ['student'],
      default: 'student',
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    failedLoginCount: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    profilePicUrl: {
      type: String,
      default: '',
    },
    profilePicPublicId: {
      type: String,
      default: '',
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Performance Indexes (cardNo & rollNo already have unique field indexes)
studentSchema.index({ mobileNo: 1 });
studentSchema.index({ createdAt: -1 });

// Hash password before saving via semaphore-bounded native bcrypt (Mongoose 9 promise hook)
studentSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await hashPassword(this.password);
  if (!this.isNew && !this._skipSessionRevokeOnRehash) {
    this.passwordChangedAt = new Date(Date.now() - 1000);
    this.tokenVersion = (this.tokenVersion || 0) + 1;
  }
});

// Compare password method (runs off main thread in libuv pool, bounded by semaphore)
studentSchema.methods.matchPassword = async function (enteredPassword) {
  return await comparePassword(enteredPassword, this.password);
};

const Student = mongoose.model('Student', studentSchema);
export default Student;
