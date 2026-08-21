import Student from '../models/Student.js';
import generateToken from '../utils/generateToken.js';

// @desc    Register a new student
// @route   POST /api/student/register
// @access  Public
export const registerStudent = async (req, res) => {
  try {
    const { name, rollNo, mobileNo, className, password } = req.body;

    if (!name || !rollNo || !mobileNo || !password) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    }

    if (mobileNo.replace(/\D/g, '').length < 10) {
      return res.status(400).json({ message: 'Please provide a valid 10-digit mobile number' });
    }

    // Check if rollNo already exists
    const existingStudent = await Student.findOne({ rollNo: rollNo.trim() });
    if (existingStudent) {
      return res.status(400).json({ message: `Roll Number '${rollNo}' is already registered` });
    }

    const student = await Student.create({
      name,
      rollNo: rollNo.trim(),
      mobileNo,
      className: className || 'Class 10',
      password,
      role: 'student',
    });

    const token = generateToken(student._id, 'student', {
      name: student.name,
      rollNo: student.rollNo,
    });

    return res.status(201).json({
      token,
      user: {
        id: student._id,
        name: student.name,
        rollNo: student.rollNo,
        mobileNo: student.mobileNo,
        className: student.className,
        role: student.role,
      },
      message: 'Student registered successfully',
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Login student
// @route   POST /api/student/login
// @access  Public
export const loginStudent = async (req, res) => {
  try {
    const { rollNo, password } = req.body;

    if (!rollNo || !password) {
      return res.status(400).json({ message: 'Please enter Roll Number and Password' });
    }

    const student = await Student.findOne({ rollNo: rollNo.trim() });
    if (!student) {
      return res.status(401).json({ message: 'Invalid Roll Number or Password' });
    }

    const isMatch = await student.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid Roll Number or Password' });
    }

    const token = generateToken(student._id, 'student', {
      name: student.name,
      rollNo: student.rollNo,
    });

    return res.json({
      token,
      user: {
        id: student._id,
        name: student.name,
        rollNo: student.rollNo,
        mobileNo: student.mobileNo,
        className: student.className,
        profilePicUrl: student.profilePicUrl || '',
        role: student.role,
      },
      message: 'Login successful',
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get student profile
// @route   GET /api/student/profile
// @access  Private
export const getStudentProfile = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id).select('-password');
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }
    return res.json({
      user: {
        id: student._id,
        name: student.name,
        rollNo: student.rollNo,
        mobileNo: student.mobileNo,
        className: student.className,
        profilePicUrl: student.profilePicUrl || '',
        role: student.role,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Update student profile
// @route   PUT /api/student/profile
// @access  Private
export const updateStudentProfile = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id);
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    const { name, mobileNo, profilePicUrl, currentPassword, newPassword } = req.body;

    if (name) student.name = name.trim();
    if (profilePicUrl !== undefined) student.profilePicUrl = profilePicUrl;
    if (mobileNo) {
      if (mobileNo.replace(/\D/g, '').length < 10) {
        return res.status(400).json({ message: 'Please provide a valid 10-digit mobile number' });
      }
      student.mobileNo = mobileNo.trim();
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password' });
      }
      const isMatch = await student.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({ message: 'Incorrect current password' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters long' });
      }
      student.password = newPassword;
    }

    const updatedStudent = await student.save();

    return res.json({
      user: {
        id: updatedStudent._id,
        name: updatedStudent.name,
        rollNo: updatedStudent.rollNo,
        mobileNo: updatedStudent.mobileNo,
        className: updatedStudent.className,
        profilePicUrl: updatedStudent.profilePicUrl || '',
        role: updatedStudent.role,
      },
      message: 'Profile updated successfully',
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

