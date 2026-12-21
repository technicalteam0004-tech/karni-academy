import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { validateEnv } from '../config/env.js';
import { validateJwtSecret, getJwtSecret } from '../utils/generateToken.js';
import Teacher from '../models/Teacher.js';
import { seedTeacherAccount } from '../utils/seedTeacher.js';

describe('Task 1 — Insecure Defaults Removal & Boot Validation', () => {
  const validEnv = {
    NODE_ENV: 'production',
    PORT: '5000',
    MONGO_URI: 'mongodb+srv://user:pass@cluster0.mongodb.net/karni_academy',
    JWT_SECRET: 'a_very_strong_random_secret_with_32_plus_chars',
    FRONTEND_URL: 'https://karni-academy.vercel.app',
  };

  describe('validateEnv (Zod schema)', () => {
    it('defaults NODE_ENV to production when unset (fail-safe)', () => {
      const { NODE_ENV, ...withoutNodeEnv } = validEnv;
      const parsed = validateEnv(withoutNodeEnv);
      expect(parsed.NODE_ENV).toBe('production');
    });

    it('rejects localhost MONGO_URI in production (or when NODE_ENV omitted)', () => {
      expect(() =>
        validateEnv({
          ...validEnv,
          NODE_ENV: undefined,
          MONGO_URI: 'mongodb://127.0.0.1:27017/karni_academy',
        })
      ).toThrow(/MONGO_URI/);
    });

    it('rejects missing or short JWT_SECRET (< 32 chars)', () => {
      expect(() => validateEnv({ ...validEnv, JWT_SECRET: 'short_secret' })).toThrow(/JWT_SECRET/);
      expect(() => validateEnv({ ...validEnv, JWT_SECRET: '' })).toThrow(/JWT_SECRET/);
    });

    it('rejects missing or invalid FRONTEND_URL', () => {
      expect(() => validateEnv({ ...validEnv, FRONTEND_URL: '' })).toThrow(/FRONTEND_URL/);
      expect(() => validateEnv({ ...validEnv, FRONTEND_URL: 'not-a-url' })).toThrow(/FRONTEND_URL/);
    });

    it('accepts comma-separated valid FRONTEND_URL values', () => {
      const parsed = validateEnv({
        ...validEnv,
        FRONTEND_URL: 'https://karni-academy.vercel.app/, https://admin.karni-academy.com',
      });
      expect(parsed.FRONTEND_URLS).toEqual([
        'https://karni-academy.vercel.app',
        'https://admin.karni-academy.com',
      ]);
    });
  });

  describe('validateJwtSecret & getJwtSecret', () => {
    it('throws when JWT_SECRET is missing or shorter than 32 chars', () => {
      expect(() => validateJwtSecret(undefined)).toThrow(/32 characters/);
      expect(() => validateJwtSecret('')).toThrow(/32 characters/);
      expect(() => validateJwtSecret('dev_only_local_secret_change_me')).toThrow(/32 characters/);
    });

    it('returns secret when >= 32 characters and caches at startup', () => {
      const secret = '12345678901234567890123456789012';
      expect(validateJwtSecret(secret)).toBe(secret);
      expect(getJwtSecret()).toBe(process.env.JWT_SECRET);
    });

    it('exits process with readable error when env.js boots with invalid env', () => {
      const res = spawnSync(
        process.execPath,
        ['-e', "import('./config/env.js')"],
        {
          cwd: process.cwd(),
          env: {
            ...process.env,
            JWT_SECRET: 'too_short',
          },
          encoding: 'utf8',
        }
      );
      expect(res.status).toBe(1);
      expect(res.stderr).toContain('JWT_SECRET');
    });
  });

  describe('seedTeacherAccount', () => {
    const origUser = process.env.DEFAULT_TEACHER_USERNAME;
    const origPass = process.env.DEFAULT_TEACHER_PASSWORD;

    beforeEach(() => {
      delete process.env.DEFAULT_TEACHER_USERNAME;
      delete process.env.DEFAULT_TEACHER_PASSWORD;
    });

    afterEach(() => {
      vi.restoreAllMocks();
      if (origUser !== undefined) process.env.DEFAULT_TEACHER_USERNAME = origUser;
      else delete process.env.DEFAULT_TEACHER_USERNAME;
      if (origPass !== undefined) process.env.DEFAULT_TEACHER_PASSWORD = origPass;
      else delete process.env.DEFAULT_TEACHER_PASSWORD;
    });

    it('skips seeding when DEFAULT_TEACHER_USERNAME/PASSWORD are not both set', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const findSpy = vi.spyOn(Teacher, 'findOne');

      await seedTeacherAccount();

      expect(warnSpy).toHaveBeenCalledOnce();
      expect(findSpy).not.toHaveBeenCalled();
    });

    it('skips seeding when DEFAULT_TEACHER_PASSWORD is shorter than 12 chars', async () => {
      process.env.DEFAULT_TEACHER_USERNAME = 'admin';
      process.env.DEFAULT_TEACHER_PASSWORD = 'admin123';
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const createSpy = vi.spyOn(Teacher, 'create');

      await seedTeacherAccount();

      expect(warnSpy).toHaveBeenCalledOnce();
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('creates teacher when valid env vars (>= 12 char password) are set and never logs password', async () => {
      process.env.DEFAULT_TEACHER_USERNAME = 'faculty_lead';
      process.env.DEFAULT_TEACHER_PASSWORD = 'StrongFacultyPassword!2026';
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      vi.spyOn(Teacher, 'findOne').mockResolvedValue(null);
      const createSpy = vi.spyOn(Teacher, 'create').mockResolvedValue({});

      await seedTeacherAccount();

      expect(createSpy).toHaveBeenCalledWith({
        username: 'faculty_lead',
        password: 'StrongFacultyPassword!2026',
        role: 'teacher',
        isAdmin: true,
      });
      const loggedOutput = logSpy.mock.calls.flat().join(' ');
      expect(loggedOutput).not.toContain('StrongFacultyPassword!2026');
    });
  });
});
