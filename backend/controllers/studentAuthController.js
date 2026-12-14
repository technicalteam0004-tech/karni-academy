import Student from '../models/Student.js';
import generateToken from '../utils/generateToken.js';
import memoryCache from '../utils/cache.js';
import { resolveMediaUrl, validateImageUploadValue, MEDIA_FIELD_PROJECTION } from '../utils/mediaHelper.js';
import { setAuthCookie } from '../utils/cookieHelper.js';

// @desc    Register a new student
// @route   POST /api/student/register
// @access  Public
export const registerStudent = async (req, res) => {
  try {
    const { name, cardNo, rollNo, mobileNo, className, password } = req.body;
    const cardIdentifier = (cardNo || rollNo)?.trim();

    if (!name || !cardIdentifier || !mobileNo || !password) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    }

    if (mobileNo.replace(/\D/g, '').length < 10) {
      return res.status(400).json({ message: 'Please provide a valid 10-digit mobile number' });
    }

    // Check if cardNo / rollNo already exists
    const existingStudent = await Student.findOne({
      $or: [
        { cardNo: cardIdentifier },
        { rollNo: cardIdentifier },
      ],
    });
    if (existingStudent) {
      return res.status(400).json({ message: `Card Number '${cardIdentifier}' is already registered` });
    }

    const student = await Student.create({
      name: name.trim(),
      cardNo: cardIdentifier,
      rollNo: cardIdentifier,
      mobileNo: mobileNo.trim(),
      className: className || 'Class 10',
      password,
      role: 'student',
    });

    const token = generateToken(student._id, 'student', {
      name: student.name,
      cardNo: student.cardNo,
      rollNo: student.rollNo,
    });

    setAuthCookie(req, res, token);

    return res.status(201).json({
      user: {
        id: student._id,
        name: student.name,
        cardNo: student.cardNo || student.rollNo,
        rollNo: student.rollNo,
        mobileNo: student.mobileNo,
        className: student.className,
        profilePicUrl: '',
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
    const { cardNo, rollNo, mobileNo, password } = req.body;
    const cardIdentifier = (cardNo || rollNo)?.trim();

    if (!cardIdentifier || !mobileNo || !password) {
      return res.status(400).json({ message: 'Please enter Card Number, Mobile Number, and Password' });
    }

    const student = await Student.findOne({
      $or: [
        { cardNo: cardIdentifier },
        { rollNo: cardIdentifier },
      ],
    });
    if (!student) {
      return res.status(401).json({ message: 'Invalid Card Number or credentials' });
    }

    // Compare mobile numbers (normalize digits to allow dashes/spaces)
    const cleanInputMobile = mobileNo.replace(/\D/g, '');
    const cleanStudentMobile = (student.mobileNo || '').replace(/\D/g, '');
    if (cleanInputMobile !== cleanStudentMobile && mobileNo.trim() !== student.mobileNo?.trim()) {
      return res.status(401).json({ message: 'Mobile Number does not match our records' });
    }

    const isMatch = await student.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid Card Number, Mobile Number, or Password' });
    }

    const token = generateToken(student._id, 'student', {
      name: student.name,
      cardNo: student.cardNo || student.rollNo,
      rollNo: student.rollNo,
    });

    setAuthCookie(req, res, token);

    return res.json({
      user: {
        id: student._id,
        name: student.name,
        cardNo: student.cardNo || student.rollNo,
        rollNo: student.rollNo,
        mobileNo: student.mobileNo,
        className: student.className,
        profilePicUrl: resolveMediaUrl(req, 'student', student._id, student.profilePicUrl, student.updatedAt),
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
    const cacheKey = `profile:student:${req.user.id}`;
    let student = memoryCache.get(cacheKey);
    if (!student) {
      student = await Student.findById(req.user.id)
        .select({
          name: 1,
          cardNo: 1,
          rollNo: 1,
          mobileNo: 1,
          className: 1,
          role: 1,
          updatedAt: 1,
          profilePicUrl: MEDIA_FIELD_PROJECTION,
        })
        .lean();
      if (!student) {
        return res.status(404).json({ message: 'Student profile not found' });
      }
      memoryCache.set(cacheKey, student, 60);
    }
    return res.json({
      user: {
        id: student._id,
        name: student.name,
        cardNo: student.cardNo || student.rollNo,
        rollNo: student.rollNo,
        mobileNo: student.mobileNo,
        className: student.className,
        profilePicUrl: resolveMediaUrl(req, 'student', student._id, student.profilePicUrl, student.updatedAt),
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
    if (profilePicUrl !== undefined) {
      const check = validateImageUploadValue(profilePicUrl);
      if (!check.valid) {
        return res.status(400).json({ message: check.message });
      }
      if (!check.preserveExisting) {
        student.profilePicUrl = profilePicUrl;
      }
    }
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
    memoryCache.del(`profile:student:${updatedStudent._id}`);
    memoryCache.del(`media:student:${updatedStudent._id}`);
    memoryCache.del('teacher:all-students');

    if (newPassword) {
      memoryCache.del(`auth:pwchanged:student:${updatedStudent._id}`);
      const freshToken = generateToken(updatedStudent._id, 'student', {
        name: updatedStudent.name,
        cardNo: updatedStudent.cardNo || updatedStudent.rollNo,
        rollNo: updatedStudent.rollNo,
      });
      setAuthCookie(req, res, freshToken);
    }

    return res.json({
      user: {
        id: updatedStudent._id,
        name: updatedStudent.name,
        cardNo: updatedStudent.cardNo || updatedStudent.rollNo,
        rollNo: updatedStudent.rollNo,
        mobileNo: updatedStudent.mobileNo,
        className: updatedStudent.className,
        profilePicUrl: resolveMediaUrl(req, 'student', updatedStudent._id, updatedStudent.profilePicUrl, updatedStudent.updatedAt),
        role: updatedStudent.role,
      },
      message: 'Profile updated successfully',
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

