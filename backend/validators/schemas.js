import { z } from 'zod';

export const ALLOWED_CLASS_GROUPS = [
  'All',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'Foundation',
  'General',
  'SSC',
  'Banking',
  'Railway',
  'GPSC',
];

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier format');

export const idParamsSchema = z.object({ id: objectIdSchema }).strict();
export const quizIdParamsSchema = z.object({ quizId: objectIdSchema }).strict();

export const paginationQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const studentRegisterBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100),
    cardNo: z.string().trim().min(1).max(50).optional(),
    rollNo: z.string().trim().min(1).max(50).optional(),
    mobileNo: z.string().trim().min(10, 'Mobile number is required').max(20),
    className: z.enum(ALLOWED_CLASS_GROUPS).optional(),
    password: z.string().min(1, 'Password is required').max(128),
    registrationCode: z.string().trim().max(100).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.cardNo || d.rollNo), {
    message: 'Card number is required',
  });

export const studentLoginBodySchema = z
  .object({
    cardNo: z.string().trim().max(50).optional(),
    rollNo: z.string().trim().max(50).optional(),
    mobileNo: z.string().trim().max(20).optional(),
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict()
  .refine((d) => Boolean(d.cardNo || d.rollNo), {
    message: 'Card number is required',
  });

export const studentProfileUpdateBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    mobileNo: z.string().trim().min(10).max(20).optional(),
    profilePicUrl: z.string().max(4 * 1024 * 1024).optional(),
    currentPassword: z.string().max(128).optional(),
    newPassword: z.string().max(128).optional(),
  })
  .strict();

export const teacherLoginBodySchema = z
  .object({
    username: z.string().trim().min(1, 'Username is required').max(80),
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict();

export const teacherProfileUpdateBodySchema = z
  .object({
    username: z.string().trim().min(2).max(80).optional(),
    profilePicUrl: z.string().max(4 * 1024 * 1024).optional(),
    currentPassword: z.string().max(128).optional(),
    newPassword: z.string().max(128).optional(),
  })
  .strict();

export const resetStudentPasswordBodySchema = z
  .object({
    newPassword: z.string().min(1, 'New password is required').max(128),
  })
  .strict();

const questionSchema = z
  .object({
    _id: objectIdSchema.optional(),
    questionText: z.string().trim().min(1, 'Question text is required').max(2000),
    type: z.enum(['mcq', 'text']).default('mcq'),
    options: z.array(z.string().trim().min(1).max(500)).max(6).optional(),
    correctAnswer: z.union([z.string(), z.number()]).transform((v) => String(v).trim()),
    marks: z.coerce.number().min(0.25).max(100),
    negativeMarks: z
      .union([z.null(), z.literal(''), z.coerce.number().min(0).max(100)])
      .optional()
      .transform((val) => (val === '' || val === undefined || val === null ? null : Number(val))),
  })
  .strict()
  .superRefine((q, ctx) => {
    if (!q.correctAnswer) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Correct answer is required', path: ['correctAnswer'] });
    }
    if (q.type === 'mcq') {
      if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'MCQ questions require 2 to 6 non-empty options',
          path: ['options'],
        });
      } else if (!q.options.some((opt) => opt.trim() === q.correctAnswer.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Correct answer must match one of the options',
          path: ['correctAnswer'],
        });
      }
    }
    if (q.negativeMarks !== null && q.negativeMarks > q.marks) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Negative marks cannot exceed question marks',
        path: ['negativeMarks'],
      });
    }
  });

const deadlineSchema = z
  .union([z.null(), z.literal(''), z.string().datetime({ offset: true }).or(z.string().min(4).max(64))])
  .optional()
  .refine(
    (val) => {
      if (!val) return true;
      return !Number.isNaN(new Date(val).getTime());
    },
    { message: 'Invalid deadline date format' }
  );

export const quizCreateBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Quiz title is required').max(200),
    subject: z.string().trim().min(1, 'Subject is required').max(100),
    description: z.string().trim().max(2000).optional(),
    timeLimit: z.coerce.number().min(0).max(600).default(0),
    timerMode: z.enum(['whole', 'perQuestion', 'perQuestionWithPrevious']).default('whole'),
    timePerQuestion: z.coerce.number().min(5).max(3600).default(60),
    classGroup: z.enum(ALLOWED_CLASS_GROUPS).default('All'),
    deadline: deadlineSchema.refine(
      (val) => !val || new Date(val).getTime() > Date.now(),
      { message: 'Quiz deadline must be in the future' }
    ),
    isPublished: z.boolean().default(false),
    questions: z.array(questionSchema).min(1, 'At least one question is required').max(200),
  })
  .strict();

export const quizUpdateBodySchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    subject: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(2000).optional(),
    timeLimit: z.coerce.number().min(0).max(600).optional(),
    timerMode: z.enum(['whole', 'perQuestion', 'perQuestionWithPrevious']).optional(),
    timePerQuestion: z.coerce.number().min(5).max(3600).optional(),
    classGroup: z.enum(ALLOWED_CLASS_GROUPS).optional(),
    deadline: deadlineSchema,
    isPublished: z.boolean().optional(),
    questions: z.array(questionSchema).min(1).max(200).optional(),
  })
  .strict();

const submissionAnswerItemSchema = z
  .object({
    questionId: objectIdSchema,
    answerGiven: z
      .union([z.string(), z.number(), z.null(), z.undefined()])
      .transform((v) => (v === null || v === undefined ? '' : String(v)))
      .refine((s) => s.length <= 500, 'Answer text exceeds 500 characters'),
  })
  .strict();

export const quizSubmitBodySchema = z
  .object({
    answers: z.array(submissionAnswerItemSchema).max(200).default([]),
  })
  .strict();

export const quizViolationBodySchema = z
  .object({
    answers: z.array(submissionAnswerItemSchema).max(200).optional(),
  })
  .strict();

export const videoUploadBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Video title is required').max(200),
    description: z.string().trim().max(2000).optional(),
    youtubeUrl: z.string().trim().min(1, 'YouTube URL is required').max(500),
    subject: z.string().trim().min(1, 'Subject is required').max(100),
  })
  .strict();

export const videoUpdateBodySchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    youtubeUrl: z.string().trim().min(1).max(500).optional(),
    subject: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const videoListQuerySchema = z
  .object({
    subject: z.string().trim().max(50).optional(),
    page: z.coerce.number().int().min(1).max(10000).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const achieverCreateBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100),
    rollNo: z.string().trim().max(50).optional(),
    className: z.enum(ALLOWED_CLASS_GROUPS).optional(),
    title: z.string().trim().max(150).optional(),
    quizOrEvent: z.string().trim().max(150).optional(),
    scoreOrBadge: z.string().trim().max(100).optional(),
    description: z.string().trim().max(1000).optional(),
    passingYear: z.union([z.string().trim().max(20), z.number().int().min(1950).max(2100)]).optional(),
    featured: z.boolean().optional(),
    profilePicUrl: z.string().max(4 * 1024 * 1024).optional(),
  })
  .strict();

export const achieverUpdateBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    rollNo: z.string().trim().max(50).optional(),
    className: z.enum(ALLOWED_CLASS_GROUPS).optional(),
    title: z.string().trim().max(150).optional(),
    quizOrEvent: z.string().trim().max(150).optional(),
    scoreOrBadge: z.string().trim().max(100).optional(),
    description: z.string().trim().max(1000).optional(),
    passingYear: z.union([z.string().trim().max(20), z.number().int().min(1950).max(2100)]).optional(),
    featured: z.boolean().optional(),
    profilePicUrl: z.string().max(4 * 1024 * 1024).optional(),
  })
  .strict();
