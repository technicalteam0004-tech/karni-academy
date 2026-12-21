import Teacher from '../models/Teacher.js';

export const seedTeacherAccount = async () => {
  try {
    const username = process.env.DEFAULT_TEACHER_USERNAME?.trim();
    const password = process.env.DEFAULT_TEACHER_PASSWORD;

    if (!username || !password) {
      console.warn(
        '[Security] Skipping default teacher seeding: DEFAULT_TEACHER_USERNAME and DEFAULT_TEACHER_PASSWORD are not both set.'
      );
      return;
    }

    if (password.length < 12) {
      console.warn(
        '[Security] Skipping default teacher seeding: DEFAULT_TEACHER_PASSWORD must be at least 12 characters long.'
      );
      return;
    }

    const existingTeacher = await Teacher.findOne({ username });
    if (!existingTeacher) {
      await Teacher.create({
        username,
        password, // Pre-save hook will hash this password automatically
        role: 'teacher',
        isAdmin: true,
      });
      console.log(`Default Teacher Account Created: username="${username}"`);
    } else {
      console.log(`Teacher Account Ready: username="${username}"`);
    }
  } catch (error) {
    console.error('Error seeding teacher account:', error.message);
  }
};
