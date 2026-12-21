import { describe, it, expect, vi, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import generateToken, { verifyAccessToken, getJwtSecret } from '../utils/generateToken.js';
import { validatePasswordStrength } from '../utils/passwordPolicy.js';
import { protect } from '../middleware/authMiddleware.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import memoryCache from '../utils/cache.js';

describe('Task 3 — Authentication & Session Hardening', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    memoryCache.flush();
    delete process.env.ALLOW_BEARER_AUTH;
  });

  it('signs JWT with HS256, 1h-or-less lifetime, issuer/audience, and minimal payload (no PII)', () => {
    const token = generateToken('507f1f77bcf86cd799439011', 'student', 2);
    const decoded = verifyAccessToken(token);

    expect(decoded.id).toBe('507f1f77bcf86cd799439011');
    expect(decoded.role).toBe('student');
    expect(decoded.tv).toBe(2);
    expect(decoded.name).toBeUndefined();
    expect(decoded.cardNo).toBeUndefined();
    expect(decoded.rollNo).toBeUndefined();
    expect(decoded.iss).toBe('karni-academy');
    expect(decoded.aud).toBe('karni-academy-api');
    expect(decoded.exp - decoded.iat).toBeLessThanOrEqual(3600);
  });

  it('rejects JWT signed with wrong algorithm or missing issuer/audience', () => {
    const forged = jwt.sign({ id: '123', role: 'teacher' }, getJwtSecret(), { algorithm: 'HS512' });
    expect(() => verifyAccessToken(forged)).toThrow();
  });

  it('enforces >= 8 char password strength, rejects common passwords and card/mobile match', () => {
    expect(validatePasswordStrength('short12').valid).toBe(false);
    expect(validatePasswordStrength('password').valid).toBe(false);
    expect(validatePasswordStrength('password123').valid).toBe(false);
    expect(validatePasswordStrength('CARD102499', { cardNo: 'CARD102499' }).valid).toBe(false);
    expect(validatePasswordStrength('9876543210', { mobileNo: '9876543210' }).valid).toBe(false);
    expect(validatePasswordStrength('Karni#26', { cardNo: 'CARD1024', mobileNo: '9876543210' }).valid).toBe(true);
    expect(validatePasswordStrength('Karni#Secure2026!', { cardNo: 'CARD1024', mobileNo: '9876543210' }).valid).toBe(true);
  });

  it('rejects Authorization Bearer fallback when ALLOW_BEARER_AUTH is not true', async () => {
    const token = generateToken('507f1f77bcf86cd799439011', 'student', 0);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const statusMock = vi.fn(() => ({ json: vi.fn() }));
    const res = { status: statusMock, clearCookie: vi.fn() };
    const next = vi.fn();

    await protect(req, res, next);
    expect(statusMock).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects valid JWT immediately when tokenVersion bumped (password reset / logout-all)', async () => {
    const token = generateToken('507f1f77bcf86cd799439011', 'student', 0);
    vi.spyOn(Student, 'findById').mockReturnValue({
      select: () => ({
        lean: async () => ({
          _id: '507f1f77bcf86cd799439011',
          role: 'student',
          tokenVersion: 1,
          passwordChangedAt: null,
        }),
      }),
    });

    const req = { headers: { cookie: `karni_token=${token}` } };
    const statusMock = vi.fn(() => ({ json: vi.fn() }));
    const res = { status: statusMock, clearCookie: vi.fn() };
    const next = vi.fn();

    await protect(req, res, next);
    expect(statusMock).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows teacher request when HttpOnly cookie matches live tokenVersion and passwordChangedAt', async () => {
    const token = generateToken('507f1f77bcf86cd799439012', 'teacher', 1);
    vi.spyOn(Teacher, 'findById').mockReturnValue({
      select: () => ({
        lean: async () => ({
          _id: '507f1f77bcf86cd799439012',
          role: 'teacher',
          isAdmin: false,
          tokenVersion: 1,
          passwordChangedAt: null,
        }),
      }),
    });

    const req = { headers: { cookie: `karni_token=${token}` } };
    const res = { status: vi.fn(() => ({ json: vi.fn() })), clearCookie: vi.fn() };
    const next = vi.fn();

    await protect(req, res, next);
    expect(next).toHaveBeenCalledOnce();
    expect(req.user).toEqual({
      id: '507f1f77bcf86cd799439012',
      role: 'teacher',
      isAdmin: false,
      tv: 1,
    });
  });
});
