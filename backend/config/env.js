import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const parseFrontendUrls = (val) =>
  val
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('production'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGO_URI: z
      .string({ required_error: 'MONGO_URI is required' })
      .trim()
      .min(1, 'MONGO_URI is required')
      .refine(
        (val) => val.startsWith('mongodb://') || val.startsWith('mongodb+srv://'),
        'MONGO_URI must start with mongodb:// or mongodb+srv://'
      ),
    JWT_SECRET: z
      .string({ required_error: 'JWT_SECRET is required' })
      .min(32, 'JWT_SECRET must be at least 32 characters long'),
    FRONTEND_URL: z
      .string({ required_error: 'FRONTEND_URL is required' })
      .trim()
      .min(1, 'FRONTEND_URL must contain at least one valid origin URL')
      .refine((val) => {
        const urls = parseFrontendUrls(val);
        if (urls.length === 0) return false;
        return urls.every((u) => {
          try {
            const parsed = new URL(u);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
          } catch {
            return false;
          }
        });
      }, 'FRONTEND_URL must be a comma-separated list of valid http(s) URLs'),
    DEFAULT_TEACHER_USERNAME: z.string().trim().optional(),
    DEFAULT_TEACHER_PASSWORD: z.string().optional(),
    CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
    CLOUDINARY_API_KEY: z.string().trim().optional(),
    CLOUDINARY_API_SECRET: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.NODE_ENV === 'production' &&
      /(localhost|127\.0\.0\.1)/i.test(data.MONGO_URI)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGO_URI'],
        message: 'MONGO_URI cannot point to localhost/127.0.0.1 in production',
      });
    }
  });

export const validateEnv = (rawEnv = process.env) => {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Environment validation failed:\n${details}`);
  }
  return {
    ...result.data,
    FRONTEND_URLS: parseFrontendUrls(result.data.FRONTEND_URL),
  };
};

let env;
try {
  env = validateEnv(process.env);
  // Ensure normalized NODE_ENV default ('production' when unset) is reflected in process.env
  process.env.NODE_ENV = env.NODE_ENV;
} catch (err) {
  console.error(`\n[FATAL CONFIG ERROR] ${err.message}\n`);
  process.exit(1);
}

export default env;
