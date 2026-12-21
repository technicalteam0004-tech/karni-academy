import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const JWT_ISSUER = 'karni-academy';
const JWT_AUDIENCE = 'karni-academy-api';
const ACCESS_TOKEN_TTL = '15m';

let cachedJwtSecret = null;

export const validateJwtSecret = (secret) => {
  if (!secret || typeof secret !== 'string' || secret.length < 32) {
    throw new Error('JWT_SECRET environment variable is required and must be at least 32 characters long');
  }
  return secret;
};

export const getJwtSecret = () => {
  if (cachedJwtSecret) {
    return cachedJwtSecret;
  }
  cachedJwtSecret = validateJwtSecret(process.env.JWT_SECRET);
  return cachedJwtSecret;
};

if (process.env.JWT_SECRET) {
  cachedJwtSecret = validateJwtSecret(process.env.JWT_SECRET);
}

// Keep JWT payload minimal (id, role, tokenVersion only — zero PII)
const generateToken = (id, role, tokenVersion = 0) => {
  return jwt.sign(
    { id: String(id), role, tv: Number(tokenVersion) || 0 },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: ACCESS_TOKEN_TTL,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }
  );
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
};

export const generateOpaqueRefreshToken = () => crypto.randomBytes(48).toString('base64url');

export const hashRefreshToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');

export default generateToken;
