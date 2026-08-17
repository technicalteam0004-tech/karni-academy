import Teacher from '../models/Teacher.js';

export const seedTeacherAccount = async () => {
  try {
    const existingTeacher = await Teacher.findOne({ username: 'admin' });
    if (!existingTeacher) {
      await Teacher.create({
        username: 'admin',
        password: 'admin123', // Pre-save hook will hash this password automatically
        role: 'teacher',
      });
      console.log('Default Teacher Account Created: username="admin", password="admin123"');
    } else {
      console.log('Teacher Account Ready: username="admin"');
    }
  } catch (error) {
    console.error('Error seeding teacher account:', error.message);
  }
};
