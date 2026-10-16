import mongoose from 'mongoose';

export const questionSchema = new mongoose.Schema({
  questionText: {
    type: String,
    required: [true, 'Question text is required'],
    trim: true,
  },
  type: {
    type: String,
    enum: ['mcq'],
    default: 'mcq',
  },
  options: [{ type: String, trim: true }],
  correctAnswer: {
    type: String,
    trim: true,
  },
  marks: {
    type: Number,
    default: 1,
  },
  negativeMarks: {
    type: Number,
    default: null,
  },
});

const Question = mongoose.model('Question', questionSchema);
export default Question;
