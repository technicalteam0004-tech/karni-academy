import mongoose from 'mongoose';
import Teacher from '../models/Teacher.js';
import Student from '../models/Student.js';
import Quiz from '../models/Quiz.js';
import Video from '../models/Video.js';
import Submission from '../models/Submission.js';
import Attempt from '../models/Attempt.js';
import RefreshToken from '../models/RefreshToken.js';
import Achiever from '../models/Achiever.js';
import memoryCache from '../utils/cache.js';
import { staleWhileRevalidate } from '../utils/singleFlight.js';
import { buildPreSerializedPayload, sendPreSerializedJson } from '../utils/httpCacheHelper.js';
import { resolveMediaUrl, storeAvatarMedia, MEDIA_FIELD_PROJECTION } from '../utils/mediaHelper.js';
import {
  destroyCloudinaryAsset,
  deleteCloudinaryPrefix,
  isCloudinaryAssetUrl,
} from '../utils/cloudinary.js';
import { parsePagination, setPaginationHeaders } from '../utils/paginationHelper.js';
import { validatePasswordStrength } from '../utils/passwordPolicy.js';
import { needsPasswordRehash } from '../utils/passwordHash.js';
import { recordAuditEvent } from '../utils/auditLogger.js';
import {
  issueAuthSession,
  revokeAllUserSessions,
  runConstantTimeDummyBcrypt,
  recordFailedLoginAttempt,
  resetFailedLoginAttempts,
} from '../utils/authSessionHelper.js';

// @desc    Login teacher
// @route   POST /api/teacher/login
// @access  Public
export const loginTeacher = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Please enter Username and Password' });
    }

    const teacher = await Teacher.findOne({ username: username.trim() }).select('+password');
    if (!teacher) {
      await runConstantTimeDummyBcrypt(password);
      res.locals.auditLogged = true;
      await recordAuditEvent({ req, role: 'teacher', action: 'teacher_login_failed', outcome: 'failure' });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (teacher.lockUntil && teacher.lockUntil > new Date()) {
      await runConstantTimeDummyBcrypt(password);
      res.locals.auditLogged = true;
      await recordAuditEvent({ req, actorId: teacher._id, role: 'teacher', action: 'teacher_login_locked', targetType: 'teacher', targetId: teacher._id, outcome: 'blocked' });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await teacher.matchPassword(password);
    if (!isMatch) {
      await recordFailedLoginAttempt(teacher);
      res.locals.auditLogged = true;
      await recordAuditEvent({ req, actorId: teacher._id, role: 'teacher', action: 'teacher_login_failed', targetType: 'teacher', targetId: teacher._id, outcome: 'failure' });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    await resetFailedLoginAttempts(teacher);
    if (needsPasswordRehash(teacher.password)) {
      teacher._skipSessionRevokeOnRehash = true;
      teacher.password = password;
      await teacher.save();
    }
    const { csrfToken } = await issueAuthSession(req, res, teacher, 'teacher');
    await recordAuditEvent({ req, actorId: teacher._id, role: 'teacher', action: 'teacher_login_success', targetType: 'teacher', targetId: teacher._id, outcome: 'success' });

    return res.json({
      csrfToken,
      user: {
        id: teacher._id,
        username: teacher.username,
        profilePicUrl: resolveMediaUrl(req, 'teacher', teacher._id, teacher.profilePicUrl, teacher.updatedAt),
        role: teacher.role,
      },
      message: 'Teacher login successful',
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get teacher profile
// @route   GET /api/teacher/profile
// @access  Private
export const getTeacherProfile = async (req, res, next) => {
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
      ...(res.locals?.csrfToken ? { csrfToken: res.locals.csrfToken } : {}),
      user: {
        id: teacher._id,
        username: teacher.username,
        profilePicUrl: resolveMediaUrl(req, 'teacher', teacher._id, teacher.profilePicUrl, teacher.updatedAt),
        role: teacher.role,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Update teacher profile
// @route   PUT /api/teacher/profile
// @access  Private
export const updateTeacherProfile = async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.user.id).select('+password');
    if (!teacher) {
      return res.status(404).json({ message: 'Teacher profile not found' });
    }

    const { username, profilePicUrl, currentPassword, newPassword } = req.body;

    if (username && username.trim()) {
      const existing = await Teacher.findOne({ username: username.trim() }).lean();
      if (existing && existing._id.toString() !== teacher._id.toString()) {
        return res.status(400).json({ message: 'Username already in use' });
      }
      teacher.username = username.trim();
    }

    if (profilePicUrl !== undefined) {
      const stored = await storeAvatarMedia(profilePicUrl, {
        folder: 'karni-academy/teachers',
        publicId: String(teacher._id),
      });
      if (!stored.valid) {
        return res.status(stored.statusCode || 400).json({ message: stored.message });
      }
      if (!stored.omit) {
        if (!stored.url && teacher.profilePicPublicId) {
          await destroyCloudinaryAsset(teacher.profilePicPublicId);
        }
        teacher.profilePicUrl = stored.url;
        teacher.profilePicPublicId = stored.publicId || '';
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
      const pwCheck = validatePasswordStrength(newPassword, {
        username: teacher.username,
      });
      if (!pwCheck.valid) {
        return res.status(400).json({ message: pwCheck.message });
      }
      teacher.password = newPassword;
    }

    const updatedTeacher = await teacher.save();
    memoryCache.del(`profile:teacher:${updatedTeacher._id}`);
    memoryCache.del(`media:teacher:${updatedTeacher._id}`);

    let rotatedCsrf = null;
    if (newPassword) {
      await revokeAllUserSessions(updatedTeacher._id, 'teacher');
      const session = await issueAuthSession(req, res, updatedTeacher, 'teacher');
      rotatedCsrf = session.csrfToken;
      await recordAuditEvent({ req, actorId: updatedTeacher._id, role: 'teacher', action: 'teacher_password_changed', targetType: 'teacher', targetId: updatedTeacher._id, outcome: 'success' });
    }

    return res.json({
      ...(rotatedCsrf ? { csrfToken: rotatedCsrf } : {}),
      user: {
        id: updatedTeacher._id,
        username: updatedTeacher.username,
        profilePicUrl: resolveMediaUrl(req, 'teacher', updatedTeacher._id, updatedTeacher.profilePicUrl, updatedTeacher.updatedAt),
        role: updatedTeacher.role,
      },
      message: 'Profile updated successfully',
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get stats and recent submissions for Teacher Dashboard
// @route   GET /api/teacher/dashboard-stats
// @access  Private/Teacher
export const getDashboardStats = async (req, res, next) => {
  try {
    const cacheKey = 'teacher:dashboard-stats';
    const serialized = await staleWhileRevalidate(memoryCache, cacheKey, 20, 20, async () => {
      const [totalStudents, activeQuizzes, totalVideos, recentRaw] = await Promise.all([
        Student.estimatedDocumentCount(),
        Quiz.countDocuments({ isPublished: true }),
        Video.estimatedDocumentCount(),
        Submission.find()
          .select('-answers')
          .sort({ createdAt: -1 })
          .limit(10)
          .maxTimeMS(8000)
          .lean(),
      ]);

      const studentIds = Array.from(
        new Set(recentRaw.map((s) => (s.studentId ? String(s.studentId) : '')).filter(Boolean))
      );
      const quizIds = Array.from(
        new Set(recentRaw.map((s) => (s.quizId ? String(s.quizId) : '')).filter(Boolean))
      );

      const [students, quizzes] = await Promise.all([
        studentIds.length > 0
          ? Student.find({ _id: mongoose.trusted({ $in: studentIds }) }).select('name rollNo className').maxTimeMS(8000).lean()
          : [],
        quizIds.length > 0
          ? Quiz.find({ _id: mongoose.trusted({ $in: quizIds }) }).select('title subject').maxTimeMS(8000).lean()
          : [],
      ]);

      const studentMap = new Map(students.map((st) => [String(st._id), st]));
      const quizMap = new Map(quizzes.map((qz) => [String(qz._id), qz]));

      const recentSubmissions = recentRaw.map((s) => ({
        ...s,
        studentId: s.studentId ? studentMap.get(String(s.studentId)) || s.studentId : null,
        quizId: s.quizId ? quizMap.get(String(s.quizId)) || s.quizId : null,
      }));

      return buildPreSerializedPayload({
        totalStudents,
        activeQuizzes,
        totalVideos,
        recentSubmissions,
      });
    });

    return sendPreSerializedJson(req, res, serialized, {
      cacheControl: 'private, max-age=15',
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get all registered students (paginated, single-flight cached)
// @route   GET /api/teacher/students
// @access  Private/Teacher
export const getAllStudents = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 50, 100);
    const cacheKey = `teacher:all-students:p${page}:l${limit}`;

    const cached = await staleWhileRevalidate(memoryCache, cacheKey, 20, 20, async () => {
      const [students, total] = await Promise.all([
        Student.find()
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
          .skip(skip)
          .limit(limit)
          .maxTimeMS(8000)
          .lean(),
        Student.estimatedDocumentCount(),
      ]);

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

      const items = students.map((s) => ({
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

      return { items, total };
    });

    setPaginationHeaders(res, { page, limit, total: cached.total });
    const enrichedStudents = cached.items.map((s) => ({
      ...s,
      profilePicUrl: resolveMediaUrl(req, 'student', s._id, s.profilePicUrl, s.updatedAt),
    }));

    return res.json(enrichedStudents);
  } catch (error) {
    return next(error);
  }
};

// @desc    Reset a student's forgotten password (Teacher only)
// @route   PUT /api/teacher/students/:id/reset-password
// @access  Private/Teacher
export const resetStudentPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;

    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const pwCheck = validatePasswordStrength(String(newPassword || ''), {
      cardNo: student.cardNo,
      rollNo: student.rollNo,
      mobileNo: student.mobileNo,
    });
    if (!pwCheck.valid) {
      return res.status(400).json({ message: pwCheck.message });
    }

    student.password = String(newPassword);
    await student.save();
    await revokeAllUserSessions(student._id, 'student');
    await recordAuditEvent({ req, action: 'teacher_reset_student_password', targetType: 'student', targetId: student._id, outcome: 'success' });

    return res.json({
      message: `Password updated successfully for ${student.name}`,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Invalidate all cache namespaces affected when student records or attempts change.
 */
const clearAllStudentRelatedCaches = () => {
  for (const prefix of ['auth:', 'teacher:', 'submissions:', 'home:', 'quiz:', 'media:', 'profile:']) {
    memoryCache.delByPrefix(prefix);
  }
};

/**
 * @desc    Delete a single student and cascade-clean submissions, attempts, refresh tokens, and achiever links
 * @route   DELETE /api/teacher/students/:id
 * @access  Private (Teacher only)
 */
export const deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id)
      .select('_id name rollNo profilePicUrl profilePicPublicId')
      .lean();
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const studentAssetId =
      student.profilePicPublicId ||
      (isCloudinaryAssetUrl(student.profilePicUrl) ? `karni-academy/students/${student._id}` : '');

    await Promise.all([
      Student.deleteOne({ _id: student._id }),
      Submission.deleteMany({ studentId: student._id }),
      Attempt.deleteMany({ studentId: student._id }),
      RefreshToken.deleteMany({ userId: student._id, role: 'student' }),
      Achiever.updateMany({ studentId: student._id }, { $unset: { studentId: '' } }),
      studentAssetId ? destroyCloudinaryAsset(studentAssetId) : Promise.resolve(false),
    ]);

    clearAllStudentRelatedCaches();

    await recordAuditEvent({
      req,
      action: 'teacher_delete_student',
      targetType: 'student',
      targetId: student._id,
      outcome: 'success',
    });

    return res.json({
      message: `Deleted student ${student.name}`,
      deletedId: String(student._id),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @desc    Delete all students and cascade-clean submissions, attempts, student refresh tokens, and achiever links
 * @route   DELETE /api/teacher/students
 * @access  Private (Teacher only)
 */
export const deleteAllStudents = async (req, res, next) => {
  try {
    const [studentRes] = await Promise.all([
      Student.deleteMany({}),
      Submission.deleteMany({}),
      Attempt.deleteMany({}),
      RefreshToken.deleteMany({ role: 'student' }),
      Achiever.updateMany({}, { $unset: { studentId: '' } }),
      deleteCloudinaryPrefix('karni-academy/students/'),
    ]);

    clearAllStudentRelatedCaches();

    const deletedCount = studentRes?.deletedCount ?? 0;

    await recordAuditEvent({
      req,
      action: 'teacher_delete_all_students',
      targetType: 'student',
      outcome: 'success',
    });

    return res.json({
      message: deletedCount > 0 ? `Deleted all ${deletedCount} students` : 'No students to delete',
      deletedCount,
    });
  } catch (error) {
    return next(error);
  }
};




