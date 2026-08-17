import mongoose from 'mongoose';

export const questionSchema = new mongoose.Schema({
  questionText: {
    type: String,
    required: [true, 'Question text is required'],
    trim: true,
  },
  type: {
    type: String,
    enum: ['mcq', 'trueFalse', 'short'],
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
});

const Question = mongoose.model('Question', questionSchema);
export default Question;
