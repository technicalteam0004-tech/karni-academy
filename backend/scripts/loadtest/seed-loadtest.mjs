import '../../config/env.js';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import connectDB from '../../config/db.js';
import Student from '../../models/Student.js';
import Teacher from '../../models/Teacher.js';
import Quiz from '../../models/Quiz.js';
import Attempt from '../../models/Attempt.js';
import Submission from '../../models/Submission.js';

const STUDENT_COUNT = Number(process.env.LOADTEST_STUDENT_COUNT || 100);
const STUDENT_PREFIX = process.env.LOADTEST_STUDENT_PREFIX || 'LTSTU';
const STUDENT_MOBILE = process.env.LOADTEST_STUDENT_MOBILE || '9999999000';
const STUDENT_PASSWORD = process.env.LOADTEST_STUDENT_PASSWORD || 'LoadTest#Pass2026!';
const TEACHER_USERNAME = process.env.LOADTEST_TEACHER_USERNAME || 'loadtest_teacher';
const TEACHER_PASSWORD = process.env.LOADTEST_TEACHER_PASSWORD || 'LoadTestTeacher#2026!';

const run = async () => {
  await connectDB();

  let teacher = await Teacher.findOne({ username: TEACHER_USERNAME });
  if (!teacher) {
    teacher = await Teacher.create({
      username: TEACHER_USERNAME,
      password: TEACHER_PASSWORD,
      role: 'teacher',
      isAdmin: true,
    });
  }

  const passwordHash = await bcrypt.hash(STUDENT_PASSWORD, 10);
  const existing = await Student.find({ cardNo: new RegExp(`^${STUDENT_PREFIX}`) })
    .select('cardNo')
    .lean();
  const existingSet = new Set(existing.map((s) => s.cardNo));

  const toInsert = [];
  for (let i = 1; i <= STUDENT_COUNT; i += 1) {
    const cardNo = `${STUDENT_PREFIX}${String(i).padStart(3, '0')}`;
    if (!existingSet.has(cardNo)) {
      toInsert.push({
        name: `Load Test Student ${i}`,
        cardNo,
        rollNo: cardNo,
        mobileNo: STUDENT_MOBILE,
        className: 'Class 10',
        password: passwordHash,
        role: 'student',
      });
    }
  }
  if (toInsert.length > 0) {
    await Student.insertMany(toInsert, { ordered: false });
  }

  // Create fresh published quiz (clean prior loadtest submissions/attempts)
  let quiz = await Quiz.findOne({ title: 'Load Test Benchmark Quiz', teacherId: teacher._id });
  if (!quiz) {
    quiz = await Quiz.create({
      teacherId: teacher._id,
      title: 'Load Test Benchmark Quiz',
      subject: 'Benchmark',
      description: 'Automated load test fixture quiz',
      timeLimit: 30,
      timerMode: 'whole',
      timePerQuestion: 60,
      classGroup: 'All',
      isPublished: true,
      totalMarks: 5,
      questions: Array.from({ length: 5 }, (_, idx) => ({
        questionText: `Benchmark Question ${idx + 1}`,
        type: 'mcq',
        options: ['Option A', 'Option B', 'Option C', 'Option D'],
        correctAnswer: 'Option A',
        marks: 1,
        negativeMarks: 0.25,
      })),
    });
  }

  await Promise.all([
    Attempt.deleteMany({ quizId: quiz._id }),
    Submission.deleteMany({ quizId: quiz._id }),
  ]);

  const seedSummary = {
    quizId: String(quiz._id),
    questionIds: quiz.questions.map((q) => String(q._id)),
    teacherUsername: TEACHER_USERNAME,
    teacherPassword: TEACHER_PASSWORD,
    studentCount: STUDENT_COUNT,
    studentPrefix: STUDENT_PREFIX,
    studentMobile: STUDENT_MOBILE,
    studentPassword: STUDENT_PASSWORD,
  };

  const outPath = path.resolve(process.cwd(), 'scripts/loadtest/.seed.json');
  fs.writeFileSync(outPath, JSON.stringify(seedSummary, null, 2));
  console.log(`Seeded ${STUDENT_COUNT} students & quiz ${seedSummary.quizId} -> ${outPath}`);
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error('Loadtest seed failed:', err.message);
  process.exit(1);
});
