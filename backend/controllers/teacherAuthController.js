import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';
import Quiz from '../models/Quiz.js';
import Video from '../models/Video.js';
import Submission from '../models/Submission.js';
import generateToken from '../utils/generateToken.js';
import memoryCache from '../utils/cache.js';
import { resolveMediaUrl, validateImageUploadValue, MEDIA_FIELD_PROJECTION } from '../utils/mediaHelper.js';
import { setAuthCookie } from '../utils/cookieHelper.js';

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

    setAuthCookie(req, res, token);

    return res.json({
      user: {
        id: teacher._id,
        username: teacher.username,
        profilePicUrl: resolveMediaUrl(req, 'teacher', teacher._id, teacher.profilePicUrl, teacher.updatedAt),
        role: teacher.role,
      },
      message: 'Teacher login successful',
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get teacher profile
// @route   GET /api/teacher/profile
// @access  Private
export const getTeacherProfile = async (req, res) => {
  try {
    const cacheKey = `profile:teacher:${req.user.id}`;
    let teacher = memoryCache.get(cacheKey);
    if (!teacher) {
      teacher = await Teacher.findById(req.user.id)
        .select({ username: 1, role: 1, updatedAt: 1, profilePicUrl: MEDIA_FIELD_PROJECTION })
        .lean();
      if (!teacher) {
        return res.status(404).json({ message: 'Teacher profile not found' });
      }
      memoryCache.set(cacheKey, teacher, 60);
    }
    return res.json({
      user: {
        id: teacher._id,
        username: teacher.username,
        profilePicUrl: resolveMediaUrl(req, 'teacher', teacher._id, teacher.profilePicUrl, teacher.updatedAt),
        role: teacher.role,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Update teacher profile
// @route   PUT /api/teacher/profile
// @access  Private
export const updateTeacherProfile = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.user.id);
    if (!teacher) {
      return res.status(404).json({ message: 'Teacher profile not found' });
    }

    const { username, profilePicUrl, currentPassword, newPassword } = req.body;

    if (username && username.trim()) {
      // Check if username taken by another teacher
      const existing = await Teacher.findOne({ username: username.trim() });
      if (existing && existing._id.toString() !== teacher._id.toString()) {
        return res.status(400).json({ message: 'Username already in use' });
      }
      teacher.username = username.trim();
    }

    if (profilePicUrl !== undefined) {
      const check = validateImageUploadValue(profilePicUrl);
      if (!check.valid) {
        return res.status(400).json({ message: check.message });
      }
      if (!check.preserveExisting) {
        teacher.profilePicUrl = profilePicUrl;
      }
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password' });
      }
      const isMatch = await teacher.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({ message: 'Incorrect current password' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters long' });
      }
      teacher.password = newPassword;
    }

    const updatedTeacher = await teacher.save();
    memoryCache.del(`profile:teacher:${updatedTeacher._id}`);
    memoryCache.del(`media:teacher:${updatedTeacher._id}`);

    if (newPassword) {
      memoryCache.del(`auth:pwchanged:teacher:${updatedTeacher._id}`);
      const freshToken = generateToken(updatedTeacher._id, 'teacher', {
        username: updatedTeacher.username,
      });
      setAuthCookie(req, res, freshToken);
    }

    return res.json({
      user: {
        id: updatedTeacher._id,
        username: updatedTeacher.username,
        profilePicUrl: resolveMediaUrl(req, 'teacher', updatedTeacher._id, updatedTeacher.profilePicUrl, updatedTeacher.updatedAt),
        role: updatedTeacher.role,
      },
      message: 'Profile updated successfully',
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get stats and recent submissions for Teacher Dashboard
// @route   GET /api/teacher/dashboard-stats
// @access  Private/Teacher
export const getDashboardStats = async (req, res) => {
  try {
    const cacheKey = 'teacher:dashboard-stats';
    const cached = memoryCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    // Execute all count & recent submission queries in parallel using Promise.all and .lean()
    const [totalStudents, activeQuizzes, totalVideos, recentSubmissions] = await Promise.all([
      Student.countDocuments(),
      Quiz.countDocuments({ isPublished: true }),
      Video.countDocuments(),
      Submission.find()
        .select('-answers')
        .populate('studentId', 'name rollNo className')
        .populate('quizId', 'title subject')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const responseData = {
      totalStudents,
      activeQuizzes,
      totalVideos,
      recentSubmissions,
    };

    memoryCache.set(cacheKey, responseData, 30); // 30s TTL
    return res.json(responseData);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get all registered students
// @route   GET /api/teacher/students
// @access  Private/Teacher
export const getAllStudents = async (req, res) => {
  try {
    const cacheKey = 'teacher:all-students';
    let baseStudents = memoryCache.get(cacheKey);
    if (!baseStudents) {
      const students = await Student.find()
        .select({
          name: 1,
          rollNo: 1,
          mobileNo: 1,
          className: 1,
          updatedAt: 1,
          createdAt: 1,
          profilePicUrl: MEDIA_FIELD_PROJECTION,
        })
        .sort({ createdAt: -1 })
        .lean();

      const studentIds = students.map((s) => s._id);
      const submissions = await Submission.aggregate([
        { $match: { studentId: { $in: studentIds } } },
        {
          $group: {
            _id: '$studentId',
            totalQuizzes: { $sum: 1 },
            lastAttempt: { $max: '$createdAt' },
          },
        },
      ]);

      const submissionMap = {};
      submissions.forEach((sub) => {
        submissionMap[sub._id.toString()] = {
          totalQuizzes: sub.totalQuizzes,
          lastAttempt: sub.lastAttempt,
        };
      });

      baseStudents = students.map((s) => ({
        _id: s._id,
        name: s.name,
        rollNo: s.rollNo,
        mobileNo: s.mobileNo,
        className: s.className || 'Class 10',
        profilePicUrl: s.profilePicUrl || '',
        updatedAt: s.updatedAt,
        createdAt: s.createdAt,
        totalQuizzes: submissionMap[s._id.toString()]?.totalQuizzes || 0,
        lastAttempt: submissionMap[s._id.toString()]?.lastAttempt || null,
      }));

      memoryCache.set(cacheKey, baseStudents, 30); // 30s TTL
    }

    const enrichedStudents = baseStudents.map((s) => ({
      ...s,
      profilePicUrl: resolveMediaUrl(req, 'student', s._id, s.profilePicUrl, s.updatedAt),
    }));

    return res.json(enrichedStudents);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Reset a student's forgotten password (Teacher only)
// @route   PUT /api/teacher/students/:id/reset-password
// @access  Private/Teacher
export const resetStudentPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;

    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    }

    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    student.password = String(newPassword);
    await student.save();
    memoryCache.del(`auth:pwchanged:student:${student._id}`);

    return res.json({
      message: `Password updated successfully for ${student.name}`,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};



