import Teacher from '../models/Teacher.js';

export const seedTeacherAccount = async () => {
  try {
    const username = process.env.DEFAULT_TEACHER_USERNAME || 'admin';
    const password = process.env.DEFAULT_TEACHER_PASSWORD || 'admin123';
    const existingTeacher = await Teacher.findOne({ username });
    if (!existingTeacher) {
      await Teacher.create({
        username,
        password, // Pre-save hook will hash this password automatically
        role: 'teacher',
      });
      console.log(`Default Teacher Account Created: username="${username}"`);
    } else {
      console.log(`Teacher Account Ready: username="${username}"`);
    }
  } catch (error) {
    console.error('Error seeding teacher account:', error.message);
  }
};
