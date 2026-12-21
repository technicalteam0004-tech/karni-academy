import bcrypt from 'bcrypt';
import { hashSemaphore } from './semaphore.js';

export const getBcryptRounds = () => {
  const raw = Number(process.env.BCRYPT_ROUNDS || 10);
  if (!Number.isFinite(raw)) return 10;
  return Math.min(12, Math.max(10, Math.round(raw)));
};

export const hashPassword = async (plainPassword) =>
  hashSemaphore.run(async () => {
    const rounds = getBcryptRounds();
    const salt = await bcrypt.genSalt(rounds);
    return bcrypt.hash(String(plainPassword), salt);
  });

export const comparePassword = async (plainPassword, hashedPassword) => {
  if (!hashedPassword) return false;
  return hashSemaphore.run(() => bcrypt.compare(String(plainPassword || ''), hashedPassword));
};

export const needsPasswordRehash = (existingHash) => {
  if (typeof existingHash !== 'string') return false;
  const match = existingHash.match(/^\$2[aby]\$(\d{2})\$/);
  if (!match) return false;
  return Number(match[1]) !== getBcryptRounds();
};
