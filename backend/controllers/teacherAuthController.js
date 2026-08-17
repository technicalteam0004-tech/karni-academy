import Teacher from '../models/Teacher.js';
import generateToken from '../utils/generateToken.js';

// @desc    Login teacher
// @route   POST /api/teacher/login
// @access  Public
export const loginTeacher = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Please enter Username and Password' });
    }

    const teacher = await Teacher.findOne({ username: username.trim() });
    if (!teacher) {
      return res.status(401).json({ message: 'Invalid Username or Password' });
    }

    const isMatch = await teacher.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid Username or Password' });
    }

    const token = generateToken(teacher._id, 'teacher', {
      username: teacher.username,
    });

    return res.json({
      token,
      user: {
        id: teacher._id,
        username: teacher.username,
        role: teacher.role,
      },
      message: 'Teacher login successful',
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
