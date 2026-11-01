import Achiever from '../models/Achiever.js';
import Student from '../models/Student.js';
import memoryCache from '../utils/cache.js';

// @desc    Get all achievers / winners
// @route   GET /api/achievers
// @access  Private (Students & Teachers)
export const getAchievers = async (req, res) => {
  try {
    const cacheKey = 'achievers:all';
    const cached = memoryCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const achievers = await Achiever.find()
      .sort({ createdAt: -1 })
      .populate('studentId', 'name rollNo profilePicUrl className')
      .lean();

    memoryCache.set(cacheKey, achievers, 60); // 60s TTL
    res.json(achievers);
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
      title: title || '1st Position',
      quizOrEvent: quizOrEvent || 'Quiz Championship',
      scoreOrBadge: scoreOrBadge || 'Gold Medal',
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

    const updatedAchiever = await Achiever.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    memoryCache.del('achievers:all');
    res.json(updatedAchiever);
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
    res.json({ message: 'Achiever deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete achiever', error: error.message });
  }
};
