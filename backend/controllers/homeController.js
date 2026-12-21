import mongoose from 'mongoose';
import Quiz from '../models/Quiz.js';
import Video from '../models/Video.js';
import Student from '../models/Student.js';
import Submission from '../models/Submission.js';
import Achiever from '../models/Achiever.js';
import memoryCache from '../utils/cache.js';
import { staleWhileRevalidate } from '../utils/singleFlight.js';
import { buildPreSerializedPayload, sendPreSerializedJson } from '../utils/httpCacheHelper.js';
import { resolveMediaUrl, MEDIA_FIELD_PROJECTION } from '../utils/mediaHelper.js';
import { isQuizAccessibleToClass } from '../utils/quizAccessHelper.js';

const withMaxTime = (query, ms = 8000) =>
  typeof query?.maxTimeMS === 'function' ? query.maxTimeMS(ms) : query;

/**
 * Combined Student Home endpoint (`GET /api/student/home`)
 * Returns { quizzes, videos, submissions } in a single round-trip.
 */
export const getStudentHome = async (req, res, next) => {
  try {
    const studentId = req.user.id;

    const [sharedHome, studentSubmissions, fallbackStudentDoc] = await Promise.all([
      staleWhileRevalidate(memoryCache, 'home:student:shared', 30, 30, async () => {
        const [publishedQuizzes, videos] = await Promise.all([
          withMaxTime(
            Quiz.find({ isPublished: true })
              .select('title subject description timeLimit timerMode timePerQuestion classGroup deadline isPublished totalMarks createdAt questions._id')
              .sort({ createdAt: -1 })
              .limit(50),
            8000
          ).lean(),
          withMaxTime(
            Video.find()
              .select('title description youtubeUrl youtubeVideoId thumbnailUrl subject createdAt')
              .sort({ createdAt: -1 })
              .limit(50),
            8000
          ).lean(),
        ]);
        return { publishedQuizzes, videos };
      }),
      withMaxTime(
        Submission.find({ studentId })
          .select('quizId score totalMarks timeTaken submittedAt disqualified')
          .sort({ submittedAt: -1 })
          .limit(50),
        8000
      ).lean(),
      typeof req.user.className === 'string'
        ? Promise.resolve(null)
        : withMaxTime(Student.findById(studentId).select('className'), 8000).lean(),
    ]);

    const studentClassName =
      typeof req.user.className === 'string' ? req.user.className : fallbackStudentDoc?.className;
    const submissionMap = new Map();
    const quizTitleMap = new Map();
    sharedHome.publishedQuizzes.forEach((q) => quizTitleMap.set(String(q._id), q));
    studentSubmissions.forEach((sub) => submissionMap.set(String(sub.quizId), sub));

    const quizzes = sharedHome.publishedQuizzes
      .filter((q) => isQuizAccessibleToClass(q.classGroup, studentClassName))
      .map((q) => {
        const sub = submissionMap.get(String(q._id));
        return {
          ...q,
          hasSubmitted: Boolean(sub),
          submission: sub || null,
        };
      });

    const submissions = studentSubmissions.map((s) => ({
      ...s,
      quizId: quizTitleMap.get(String(s.quizId)) || s.quizId,
    }));

    return sendPreSerializedJson(
      req,
      res,
      buildPreSerializedPayload({
        quizzes,
        videos: sharedHome.videos,
        submissions,
      }),
      { cacheControl: 'private, max-age=10' }
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * Combined Teacher Home endpoint (`GET /api/teacher/home`)
 * Returns { quizzes, stats, achievers } in a single round-trip.
 */
export const getTeacherHome = async (req, res, next) => {
  try {
    const cached = await staleWhileRevalidate(memoryCache, 'home:teacher:shared', 20, 20, async () => {
      const [quizzes, submissionCounts, totalStudents, activeQuizzes, totalVideos, recentRaw, achievers] =
        await Promise.all([
          withMaxTime(
            Quiz.find()
              .select('title subject description timeLimit timerMode timePerQuestion classGroup deadline isPublished totalMarks createdAt questions._id')
              .sort({ createdAt: -1 })
              .limit(50),
            8000
          ).lean(),
          withMaxTime(Submission.aggregate([{ $group: { _id: '$quizId', count: { $sum: 1 } } }]), 8000),
          Student.estimatedDocumentCount(),
          Quiz.countDocuments({ isPublished: true }),
          Video.estimatedDocumentCount(),
          withMaxTime(
            Submission.find().select('-answers').sort({ createdAt: -1 }).limit(10),
            8000
          ).lean(),
          withMaxTime(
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
                featured: 1,
                createdAt: 1,
                updatedAt: 1,
                profilePicUrl: MEDIA_FIELD_PROJECTION,
              })
              .sort({ createdAt: -1 })
              .limit(50),
            8000
          ).lean(),
        ]);

      const subCountMap = new Map(submissionCounts.map((s) => [String(s._id), s.count]));
      const enrichedQuizzes = quizzes.map((q) => ({
        ...q,
        submissionCount: subCountMap.get(String(q._id)) || 0,
      }));

      const studentIds = Array.from(
        new Set(recentRaw.map((s) => (s.studentId ? String(s.studentId) : '')).filter(Boolean))
      );
      const quizIds = Array.from(
        new Set(recentRaw.map((s) => (s.quizId ? String(s.quizId) : '')).filter(Boolean))
      );
      const [students, quizDocs] = await Promise.all([
        studentIds.length > 0
          ? withMaxTime(Student.find({ _id: mongoose.trusted({ $in: studentIds }) }).select('name rollNo className'), 8000).lean()
          : [],
        quizIds.length > 0
          ? withMaxTime(Quiz.find({ _id: mongoose.trusted({ $in: quizIds }) }).select('title subject'), 8000).lean()
          : [],
      ]);
      const studentMap = new Map(students.map((st) => [String(st._id), st]));
      const quizMap = new Map(quizDocs.map((qz) => [String(qz._id), qz]));

      const recentSubmissions = recentRaw.map((s) => ({
        ...s,
        studentId: s.studentId ? studentMap.get(String(s.studentId)) || s.studentId : null,
        quizId: s.quizId ? quizMap.get(String(s.quizId)) || s.quizId : null,
      }));

      return {
        quizzes: enrichedQuizzes,
        stats: {
          totalStudents,
          activeQuizzes,
          totalVideos,
          recentSubmissions,
        },
        achievers,
      };
    });

    const resolvedAchievers = cached.achievers.map((ach) => ({
      ...ach,
      profilePicUrl: resolveMediaUrl(req, 'achiever', ach._id, ach.profilePicUrl, ach.updatedAt),
    }));

    return sendPreSerializedJson(
      req,
      res,
      buildPreSerializedPayload({
        quizzes: cached.quizzes,
        stats: cached.stats,
        achievers: resolvedAchievers,
      }),
      { cacheControl: 'private, max-age=15' }
    );
  } catch (error) {
    return next(error);
  }
};
