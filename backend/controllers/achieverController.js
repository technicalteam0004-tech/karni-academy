import mongoose from 'mongoose';
import Achiever from '../models/Achiever.js';
import Student from '../models/Student.js';
import memoryCache from '../utils/cache.js';
import { staleWhileRevalidate } from '../utils/singleFlight.js';
import { buildPreSerializedPayload, sendPreSerializedJson } from '../utils/httpCacheHelper.js';
import {
  resolveMediaUrl,
  storeAvatarMedia,
  MEDIA_FIELD_PROJECTION,
} from '../utils/mediaHelper.js';
import { destroyCloudinaryAsset, isCloudinaryAssetUrl } from '../utils/cloudinary.js';
import { parsePagination, setPaginationHeaders } from '../utils/paginationHelper.js';
import { recordAuditEvent } from '../utils/auditLogger.js';

export const getAchievers = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 100, 100);
    const isTeacher = req.user?.role === 'teacher';
    const cacheKey = `achievers:list:p${page}:l${limit}`;

    const cached = await staleWhileRevalidate(memoryCache, cacheKey, 30, 30, async () => {
      const [achievers, total] = await Promise.all([
        Achiever.find()
          .select({
            name: 1,
            rollNo: 1,
            className: 1,
            title: 1,
            quizOrEvent: 1,
            scoreOrBadge: 1,
            description: 1,
            passingYear: 1,
            studentId: 1,
            createdBy: 1,
            featured: 1,
            createdAt: 1,
            updatedAt: 1,
            profilePicUrl: MEDIA_FIELD_PROJECTION,
          })
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .maxTimeMS(8000)
          .lean(),
        Achiever.estimatedDocumentCount(),
      ]);

      // Batched student lookup instead of Mongoose .populate()
      const studentIds = Array.from(
        new Set(achievers.map((a) => (a.studentId ? String(a.studentId) : '')).filter(Boolean))
      );
      const students =
        studentIds.length > 0
          ? await Student.find({ _id: mongoose.trusted({ $in: studentIds }) })
              .select('name className')
              .maxTimeMS(8000)
              .lean()
          : [];
      const studentMap = new Map(students.map((st) => [String(st._id), st]));

      const enriched = achievers.map((a) => ({
        ...a,
        studentId: a.studentId ? studentMap.get(String(a.studentId)) || a.studentId : null,
      }));
      return { items: enriched, total };
    });

    setPaginationHeaders(res, { page, limit, total: cached.total });
    const lightweightAchievers = cached.items.map((ach) => {
      const resolved = {
        ...ach,
        profilePicUrl: resolveMediaUrl(req, 'achiever', ach._id, ach.profilePicUrl, ach.updatedAt),
      };
      if (!isTeacher) {
        delete resolved.rollNo;
      }
      return resolved;
    });

    return sendPreSerializedJson(req, res, buildPreSerializedPayload(lightweightAchievers), {
      cacheControl: 'private, max-age=15',
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Create new manual achiever / winner
// @route   POST /api/achievers
// @access  Private (Teacher only)
export const createAchiever = async (req, res, next) => {
  try {
    const { name, rollNo, className, title, quizOrEvent, scoreOrBadge, description, profilePicUrl, passingYear, studentId } = req.body;

    const achieverId = new mongoose.Types.ObjectId();
    let selectedProfilePic = '';
    let selectedPublicId = '';

    if (profilePicUrl !== undefined) {
      const stored = await storeAvatarMedia(profilePicUrl, {
        folder: 'karni-academy/achievers',
        publicId: String(achieverId),
      });
      if (!stored.valid) {
        return res.status(stored.statusCode || 400).json({ message: stored.message });
      }
      if (!stored.omit) {
        selectedProfilePic = stored.url;
        selectedPublicId = stored.publicId || '';
      }
    }

    let selectedStudentId = studentId || null;

    // If a studentId is passed or rollNo matches an existing student, sync student info
    if (studentId) {
      const existingStudent = await Student.findById(studentId).select('profilePicUrl').lean();
      if (
        existingStudent &&
        !selectedProfilePic &&
        (existingStudent.profilePicUrl?.startsWith('data:image/') ||
          isCloudinaryAssetUrl(existingStudent.profilePicUrl))
      ) {
        selectedProfilePic = existingStudent.profilePicUrl;
      }
    } else if (rollNo) {
      const existingStudent = await Student.findOne({ rollNo }).select('profilePicUrl').lean();
      if (existingStudent) {
        selectedStudentId = existingStudent._id;
        if (
          !selectedProfilePic &&
          (existingStudent.profilePicUrl?.startsWith('data:image/') ||
            isCloudinaryAssetUrl(existingStudent.profilePicUrl))
        ) {
          selectedProfilePic = existingStudent.profilePicUrl;
        }
      }
    }

    const achiever = await Achiever.create({
      _id: achieverId,
      name,
      rollNo: rollNo || '',
      className: className || 'Class 10',
      title: (title || '').trim(),
      quizOrEvent: quizOrEvent || 'Quiz Championship',
      scoreOrBadge: (scoreOrBadge || '').trim(),
      description: description || '',
      profilePicUrl: selectedProfilePic,
      profilePicPublicId: selectedPublicId,
      passingYear: passingYear || '',
      studentId: selectedStudentId,
      createdBy: req.user.id,
    });

    memoryCache.delByPrefix('achievers:');
    memoryCache.delByPrefix('home:');
    await recordAuditEvent({ req, action: 'achiever_created', targetType: 'achiever', targetId: achiever._id, outcome: 'success' });
    res.status(201).json(achiever);
  } catch (error) {
    return next(error);
  }
};

// @desc    Update an achiever record
// @route   PUT /api/achievers/:id
// @access  Private (Teacher only)
export const updateAchiever = async (req, res, next) => {
  try {
    const achiever = await Achiever.findById(req.params.id);

    if (!achiever || (!req.user.isAdmin && String(achiever.createdBy || '') !== String(req.user.id))) {
      return res.status(404).json({ message: 'Achiever record not found' });
    }

    const ALLOWED_FIELDS = [
      'name',
      'rollNo',
      'className',
      'title',
      'quizOrEvent',
      'scoreOrBadge',
      'description',
      'passingYear',
      'featured',
      'profilePicUrl',
    ];
    const updatePayload = {};
    for (const field of ALLOWED_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(req.body, field) && req.body[field] !== undefined) {
        updatePayload[field] = req.body[field];
      }
    }

    if (updatePayload.profilePicUrl !== undefined) {
      const stored = await storeAvatarMedia(updatePayload.profilePicUrl, {
        folder: 'karni-academy/achievers',
        publicId: String(achiever._id),
      });
      if (!stored.valid) {
        return res.status(stored.statusCode || 400).json({ message: stored.message });
      }
      if (stored.omit) {
        delete updatePayload.profilePicUrl;
      } else {
        if (!stored.url && achiever.profilePicPublicId) {
          await destroyCloudinaryAsset(achiever.profilePicPublicId);
        }
        updatePayload.profilePicUrl = stored.url;
        updatePayload.profilePicPublicId = stored.publicId || '';
      }
    }

    const updatedAchiever = await Achiever.findByIdAndUpdate(
      req.params.id,
      { $set: updatePayload },
      { new: true, runValidators: true }
    ).lean();

    memoryCache.delByPrefix('achievers:');
    memoryCache.delByPrefix('home:');
    memoryCache.del(`media:achiever:${req.params.id}`);
    await recordAuditEvent({ req, action: 'achiever_updated', targetType: 'achiever', targetId: updatedAchiever._id, outcome: 'success' });
    res.json({
      ...updatedAchiever,
      profilePicUrl: resolveMediaUrl(req, 'achiever', updatedAchiever._id, updatedAchiever.profilePicUrl, updatedAchiever.updatedAt),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Delete an achiever record
// @route   DELETE /api/achievers/:id
// @access  Private (Teacher only)
export const deleteAchiever = async (req, res, next) => {
  try {
    const achiever = await Achiever.findById(req.params.id);

    if (!achiever || (!req.user.isAdmin && String(achiever.createdBy || '') !== String(req.user.id))) {
      return res.status(404).json({ message: 'Achiever record not found' });
    }

    await Achiever.findByIdAndDelete(req.params.id);
    if (achiever.profilePicPublicId) {
      await destroyCloudinaryAsset(achiever.profilePicPublicId);
    }
    memoryCache.delByPrefix('achievers:');
    memoryCache.delByPrefix('home:');
    memoryCache.del(`media:achiever:${req.params.id}`);
    await recordAuditEvent({ req, action: 'achiever_deleted', targetType: 'achiever', targetId: req.params.id, outcome: 'success' });
    res.json({ message: 'Achiever deleted successfully' });
  } catch (error) {
    return next(error);
  }
};
