import crypto from 'node:crypto';
import { comparePassword } from './passwordHash.js';
import memoryCache from './cache.js';
import RefreshToken from '../models/RefreshToken.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import generateToken, {
  generateOpaqueRefreshToken,
  hashRefreshToken,
} from './generateToken.js';
import {
  setAuthCookie,
  setRefreshCookie,
  setCsrfCookie,
  clearAuthCookie,
  clearRefreshCookie,
} from './cookieHelper.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_FAILED_LOGINS = 5;
export const ACCOUNT_LOCK_MS = 15 * 60 * 1000;

// Valid bcrypt cost-10 hash used for constant-time comparison when user is not found or locked
export const DUMMY_BCRYPT_HASH =
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export const timingSafeStringEqual = (a, b) => {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

export const runConstantTimeDummyBcrypt = async (password) => {
  await comparePassword(String(password || ''), DUMMY_BCRYPT_HASH);
};

export const recordFailedLoginAttempt = async (accountDoc) => {
  const nextCount = (accountDoc.failedLoginCount || 0) + 1;
  accountDoc.failedLoginCount = nextCount;
  if (nextCount >= MAX_FAILED_LOGINS) {
    accountDoc.lockUntil = new Date(Date.now() + ACCOUNT_LOCK_MS);
  }
  await accountDoc.save();
};

export const resetFailedLoginAttempts = async (accountDoc) => {
  if (accountDoc.failedLoginCount > 0 || accountDoc.lockUntil) {
    accountDoc.failedLoginCount = 0;
    accountDoc.lockUntil = null;
    await accountDoc.save();
  }
};

export const issueAuthSession = async (req, res, userDoc, role) => {
  const accessToken = generateToken(userDoc._id, role, userDoc.tokenVersion || 0);
  const rawRefresh = generateOpaqueRefreshToken();
  const tokenHash = hashRefreshToken(rawRefresh);
  const familyId = crypto.randomUUID();

  await RefreshToken.create({
    userId: userDoc._id,
    role,
    familyId,
    tokenHash,
    expiresAt: new Date(Date.now() + SEVEN_DAYS_MS),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 256),
    ip: String(req.ip || '').slice(0, 64),
  });

  setAuthCookie(req, res, accessToken);
  setRefreshCookie(req, res, rawRefresh);
  const csrfToken = setCsrfCookie(req, res);
  return { csrfToken };
};

export const rotateRefreshSession = async (req, res, rawRefreshToken) => {
  if (!rawRefreshToken) {
    return { ok: false, reason: 'missing' };
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  const existing = await RefreshToken.findOne({ tokenHash });
  if (!existing) {
    return { ok: false, reason: 'invalid' };
  }

  // Refresh token reuse detection: revoke entire token family immediately
  if (existing.revokedAt) {
    await RefreshToken.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    clearAuthCookie(req, res);
    clearRefreshCookie(req, res);
    return { ok: false, reason: 'reused' };
  }

  if (existing.expiresAt <= new Date()) {
    return { ok: false, reason: 'expired' };
  }

  const Model = existing.role === 'teacher' ? Teacher : Student;
  const userDoc = await Model.findById(existing.userId).select('tokenVersion role').lean();
  if (!userDoc) {
    return { ok: false, reason: 'user_missing' };
  }

  const newRawRefresh = generateOpaqueRefreshToken();
  const newTokenHash = hashRefreshToken(newRawRefresh);
  const now = new Date();

  existing.revokedAt = now;
  existing.replacedBy = newTokenHash;
  await existing.save();

  await RefreshToken.create({
    userId: existing.userId,
    role: existing.role,
    familyId: existing.familyId,
    tokenHash: newTokenHash,
    expiresAt: new Date(Date.now() + SEVEN_DAYS_MS),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 256),
    ip: String(req.ip || '').slice(0, 64),
  });

  const accessToken = generateToken(existing.userId, existing.role, userDoc.tokenVersion || 0);
  setAuthCookie(req, res, accessToken);
  setRefreshCookie(req, res, newRawRefresh);
  const csrfToken = setCsrfCookie(req, res);

  return { ok: true, csrfToken, role: existing.role, userId: existing.userId };
};

export const revokeRefreshTokenByRaw = async (rawRefreshToken) => {
  if (!rawRefreshToken) return;
  const tokenHash = hashRefreshToken(rawRefreshToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};

export const revokeAllUserSessions = async (userId, role) => {
  memoryCache.del(`auth:user:${role}:${String(userId)}`);
  await RefreshToken.updateMany(
    { userId, role, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};
