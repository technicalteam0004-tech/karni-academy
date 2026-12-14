import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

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
      minlength: 6,
    },
    role: {
      type: String,
      default: 'student',
    },
    profilePicUrl: {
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

// Performance Indexes
studentSchema.index({ cardNo: 1 });
studentSchema.index({ mobileNo: 1 });
studentSchema.index({ createdAt: -1 });

// Hash password before saving & record password change timestamp
studentSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  if (!this.isNew) {
    this.passwordChangedAt = new Date(Date.now() - 1000);
  }
  next();
});

// Compare password method
studentSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const Student = mongoose.model('Student', studentSchema);
export default Student;
