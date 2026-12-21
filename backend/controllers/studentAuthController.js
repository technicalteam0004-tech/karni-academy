import Student from '../models/Student.js';
import memoryCache from '../utils/cache.js';
import { resolveMediaUrl, storeAvatarMedia, MEDIA_FIELD_PROJECTION } from '../utils/mediaHelper.js';
import { destroyCloudinaryAsset } from '../utils/cloudinary.js';
import { validatePasswordStrength } from '../utils/passwordPolicy.js';
import { needsPasswordRehash } from '../utils/passwordHash.js';
import { recordAuditEvent } from '../utils/auditLogger.js';
import {
  issueAuthSession,
  revokeAllUserSessions,
  runConstantTimeDummyBcrypt,
  timingSafeStringEqual,
  recordFailedLoginAttempt,
  resetFailedLoginAttempts,
} from '../utils/authSessionHelper.js';

// @desc    Register a new student
// @route   POST /api/student/register
// @access  Public
export const registerStudent = async (req, res, next) => {
  try {
    const { name, cardNo, rollNo, mobileNo, className, password, registrationCode } = req.body;
    const cardIdentifier = (cardNo || rollNo)?.trim();

    if (!name || !cardIdentifier || !mobileNo || !password) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    if (
      process.env.REGISTRATION_CODE &&
      !timingSafeStringEqual(registrationCode, process.env.REGISTRATION_CODE)
    ) {
      res.locals.auditLogged = true;
      await recordAuditEvent({ req, role: 'student', action: 'student_register_blocked', outcome: 'blocked' });
      return res.status(403).json({ message: 'Invalid academy registration code' });
    }

    const pwCheck = validatePasswordStrength(password, {
      cardNo: cardIdentifier,
      rollNo: cardIdentifier,
      mobileNo,
    });
    if (!pwCheck.valid) {
      return res.status(400).json({ message: pwCheck.message });
    }

    if (mobileNo.replace(/\D/g, '').length < 10) {
      return res.status(400).json({ message: 'Please provide a valid 10-digit mobile number' });
    }

    // Check if cardNo / rollNo already exists without leaking specific card existence
    const existingStudent = await Student.findOne({
      $or: [
        { cardNo: cardIdentifier },
        { rollNo: cardIdentifier },
      ],
    }).lean();
    if (existingStudent) {
      return res.status(400).json({ message: 'Registration could not be completed with the provided details' });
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

    const { csrfToken } = await issueAuthSession(req, res, student, 'student');
    await recordAuditEvent({ req, actorId: student._id, role: 'student', action: 'student_registered', targetType: 'student', targetId: student._id, outcome: 'success' });

    return res.status(201).json({
      csrfToken,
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
    return next(error);
  }
};

// @desc    Login student
// @route   POST /api/student/login
// @access  Public
export const loginStudent = async (req, res, next) => {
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
    }).select('+password');

    if (!student) {
      await runConstantTimeDummyBcrypt(password);
      res.locals.auditLogged = true;
      await recordAuditEvent({ req, role: 'student', action: 'student_login_failed', outcome: 'failure' });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (student.lockUntil && student.lockUntil > new Date()) {
      await runConstantTimeDummyBcrypt(password);
      res.locals.auditLogged = true;
      await recordAuditEvent({ req, actorId: student._id, role: 'student', action: 'student_login_locked', targetType: 'student', targetId: student._id, outcome: 'blocked' });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const cleanInputMobile = mobileNo.replace(/\D/g, '');
    const cleanStudentMobile = (student.mobileNo || '').replace(/\D/g, '');
    const mobileMatches =
      timingSafeStringEqual(cleanInputMobile, cleanStudentMobile) ||
      timingSafeStringEqual(mobileNo.trim(), student.mobileNo?.trim());

    const passwordMatches = await student.matchPassword(password);

    if (!mobileMatches || !passwordMatches) {
      await recordFailedLoginAttempt(student);
      res.locals.auditLogged = true;
      await recordAuditEvent({ req, actorId: student._id, role: 'student', action: 'student_login_failed', targetType: 'student', targetId: student._id, outcome: 'failure' });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    await resetFailedLoginAttempts(student);
    if (needsPasswordRehash(student.password)) {
      student._skipSessionRevokeOnRehash = true;
      student.password = password;
      await student.save();
    }
    const { csrfToken } = await issueAuthSession(req, res, student, 'student');
    await recordAuditEvent({ req, actorId: student._id, role: 'student', action: 'student_login_success', targetType: 'student', targetId: student._id, outcome: 'success' });

    return res.json({
      csrfToken,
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
    return next(error);
  }
};

// @desc    Get student profile
// @route   GET /api/student/profile
// @access  Private
export const getStudentProfile = async (req, res, next) => {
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
      ...(res.locals?.csrfToken ? { csrfToken: res.locals.csrfToken } : {}),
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
    return next(error);
  }
};

// @desc    Update student profile
// @route   PUT /api/student/profile
// @access  Private
export const updateStudentProfile = async (req, res, next) => {
  try {
    const student = await Student.findById(req.user.id).select('+password');
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    const { name, mobileNo, profilePicUrl, currentPassword, newPassword } = req.body;

    if (name) student.name = name.trim();
    if (profilePicUrl !== undefined) {
      const stored = await storeAvatarMedia(profilePicUrl, {
        folder: 'karni-academy/students',
        publicId: String(student._id),
      });
      if (!stored.valid) {
        return res.status(stored.statusCode || 400).json({ message: stored.message });
      }
      if (!stored.omit) {
        if (!stored.url && student.profilePicPublicId) {
          await destroyCloudinaryAsset(student.profilePicPublicId);
        }
        student.profilePicUrl = stored.url;
        student.profilePicPublicId = stored.publicId || '';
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
      const pwCheck = validatePasswordStrength(newPassword, {
        cardNo: student.cardNo,
        rollNo: student.rollNo,
        mobileNo: student.mobileNo,
      });
      if (!pwCheck.valid) {
        return res.status(400).json({ message: pwCheck.message });
      }
      student.password = newPassword;
    }

    const updatedStudent = await student.save();
    memoryCache.del(`profile:student:${updatedStudent._id}`);
    memoryCache.del(`media:student:${updatedStudent._id}`);
    memoryCache.del('teacher:all-students');

    let rotatedCsrf = null;
    if (newPassword) {
      await revokeAllUserSessions(updatedStudent._id, 'student');
      const session = await issueAuthSession(req, res, updatedStudent, 'student');
      rotatedCsrf = session.csrfToken;
      await recordAuditEvent({ req, actorId: updatedStudent._id, role: 'student', action: 'student_password_changed', targetType: 'student', targetId: updatedStudent._id, outcome: 'success' });
    }

    return res.json({
      ...(rotatedCsrf ? { csrfToken: rotatedCsrf } : {}),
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
    return next(error);
  }
};

