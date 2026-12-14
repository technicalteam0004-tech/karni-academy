import Achiever from '../models/Achiever.js';
import Student from '../models/Student.js';
import memoryCache from '../utils/cache.js';
import { resolveMediaUrl, validateImageUploadValue, MEDIA_FIELD_PROJECTION } from '../utils/mediaHelper.js';

// @desc    Get all achievers / winners
// @route   GET /api/achievers
// @access  Private (Students & Teachers)
export const getAchievers = async (req, res) => {
  try {
    const cacheKey = 'achievers:all';
    let achievers = memoryCache.get(cacheKey);
    if (!achievers) {
      achievers = await Achiever.find()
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
        .populate('studentId', 'name rollNo className')
        .lean();
      memoryCache.set(cacheKey, achievers, 60); // 60s TTL
    }

    const lightweightAchievers = achievers.map((ach) => ({
      ...ach,
      profilePicUrl: resolveMediaUrl(req, 'achiever', ach._id, ach.profilePicUrl, ach.updatedAt),
    }));

    res.json(lightweightAchievers);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch achievers', error: error.message });
  }
};

// @desc    Create new manual achiever / winner
// @route   POST /api/achievers
// @access  Private (Teacher only)
export const createAchiever = async (req, res) => {
  try {
    const { name, rollNo, className, title, quizOrEvent, scoreOrBadge, description, profilePicUrl, passingYear, studentId } = req.body;

    if (profilePicUrl !== undefined && profilePicUrl !== '') {
      const check = validateImageUploadValue(profilePicUrl);
      if (!check.valid) {
        return res.status(400).json({ message: check.message });
      }
    }

    let selectedProfilePic = profilePicUrl || '';
    let selectedStudentId = studentId || null;

    // If a studentId is passed or rollNo matches an existing student, sync student info
    if (studentId) {
      const existingStudent = await Student.findById(studentId);
      if (existingStudent) {
        if (!selectedProfilePic) selectedProfilePic = existingStudent.profilePicUrl;
      }
    } else if (rollNo) {
      const existingStudent = await Student.findOne({ rollNo });
      if (existingStudent) {
        selectedStudentId = existingStudent._id;
        if (!selectedProfilePic) selectedProfilePic = existingStudent.profilePicUrl;
      }
    }

    const achiever = await Achiever.create({
      name,
      rollNo: rollNo || '',
      className: className || 'Class 10',
      title: (title || '').trim(),
      quizOrEvent: quizOrEvent || 'Quiz Championship',
      scoreOrBadge: (scoreOrBadge || '').trim(),
      description: description || '',
      profilePicUrl: selectedProfilePic,
      passingYear: passingYear || '',
      studentId: selectedStudentId,
      createdBy: req.user._id,
    });

    memoryCache.del('achievers:all');
    res.status(201).json(achiever);
  } catch (error) {
    res.status(400).json({ message: 'Failed to create achiever record', error: error.message });
  }
};

// @desc    Update an achiever record
// @route   PUT /api/achievers/:id
// @access  Private (Teacher only)
export const updateAchiever = async (req, res) => {
  try {
    const achiever = await Achiever.findById(req.params.id);

    if (!achiever) {
      return res.status(404).json({ message: 'Achiever record not found' });
    }

    const updatePayload = { ...req.body };
    if (updatePayload.profilePicUrl !== undefined) {
      const check = validateImageUploadValue(updatePayload.profilePicUrl);
      if (!check.valid) {
        return res.status(400).json({ message: check.message });
      }
      if (check.preserveExisting) {
        delete updatePayload.profilePicUrl;
      }
    }

    const updatedAchiever = await Achiever.findByIdAndUpdate(
      req.params.id,
      { $set: updatePayload },
      { new: true, runValidators: true }
    ).lean();

    memoryCache.del('achievers:all');
    memoryCache.del(`media:achiever:${req.params.id}`);
    res.json({
      ...updatedAchiever,
      profilePicUrl: resolveMediaUrl(req, 'achiever', updatedAchiever._id, updatedAchiever.profilePicUrl, updatedAchiever.updatedAt),
    });
  } catch (error) {
    res.status(400).json({ message: 'Failed to update achiever record', error: error.message });
  }
};

// @desc    Delete an achiever record
// @route   DELETE /api/achievers/:id
// @access  Private (Teacher only)
export const deleteAchiever = async (req, res) => {
  try {
    const achiever = await Achiever.findById(req.params.id);

    if (!achiever) {
      return res.status(404).json({ message: 'Achiever record not found' });
    }

    await Achiever.findByIdAndDelete(req.params.id);
    memoryCache.del('achievers:all');
    memoryCache.del(`media:achiever:${req.params.id}`);
    res.json({ message: 'Achiever deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete achiever', error: error.message });
  }
};
