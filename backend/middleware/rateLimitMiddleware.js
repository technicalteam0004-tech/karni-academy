import { rateLimit } from 'express-rate-limit';
import { AUTH_COOKIE_NAME, parseCookies } from '../utils/cookieHelper.js';
import { verifyAccessToken } from '../utils/generateToken.js';

/**
 * Multi-tier Express Rate Limiting tuned for Render Free single-instance & shared school Wi-Fi.
 * Note: Uses bounded in-memory counters (reset on instance restart/spin-down).
 * Move to Redis (`rate-limit-redis`) before running multiple backend instances.
 */

export const authenticatedRateLimitKeyGenerator = (req) => {
  if (req.user?.id) {
    return `user:${req.user.id}`;
  }
  const rawCookie = req.headers?.cookie;
  if (rawCookie) {
    const token = parseCookies(rawCookie)[AUTH_COOKIE_NAME];
    if (token) {
      try {
        const decoded = verifyAccessToken(token);
        if (decoded?.id) return `user:${decoded.id}`;
      } catch {
        // Fallback to IP on invalid/expired token
      }
    }
  }
  return req.ip || 'unknown';
};

// 1. Global /api limiter: 120 req/min/IP (skips health & internal probes)
export const globalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Math.max(20, Number(process.env.GLOBAL_RPM_LIMIT || 120)),
  skip: (req) => ['/healthz', '/readyz', '/internal/metrics'].includes(req.path),
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.setHeader('Retry-After', '60');
    res.status(429).json({
      message: 'Too many requests from this IP. Please slow down and try again shortly.',
    });
  },
});

// 2. Write endpoints limiter: 30 mutating requests / min / user (skips auth endpoints with dedicated limiters)
export const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  skip: (req) =>
    ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ||
    ['/student/login', '/teacher/login', '/student/register', '/auth/refresh', '/auth/logout'].includes(req.path),
  keyGenerator: authenticatedRateLimitKeyGenerator,
  validate: { keyGeneratorIpFallback: false },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.setHeader('Retry-After', '30');
    res.status(429).json({
      message: 'Too many write actions submitted. Please wait a moment and try again.',
    });
  },
});

// 3. Expensive read routes (leaderboard, results, students list): 30 req/min keyed by user.id
export const expensiveRouteLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  keyGenerator: authenticatedRateLimitKeyGenerator,
  validate: { keyGeneratorIpFallback: false },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.setHeader('Retry-After', '20');
    res.status(429).json({
      message: 'Too many refresh requests. Please wait a few seconds before reloading.',
    });
  },
});

// 4. Registration limiter: 5 attempts / hour / IP (counts ALL attempts)
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: false,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.setHeader('Retry-After', '300');
    res.status(429).json({
      message: 'Too many registration attempts from this IP. Please try again later.',
    });
  },
});

export const authRateLimitKeyGenerator = (req) => {
  const ip = req.ip || 'unknown';
  const rawIdentifier = req.body?.cardNo || req.body?.rollNo || req.body?.username || '';
  const cleanIdentifier = String(rawIdentifier).trim().toLowerCase().slice(0, 64);
  return cleanIdentifier ? `${ip}:${cleanIdentifier}` : ip;
};

// 5. Failed-only login limiter keyed by IP + login identifier so shared school Wi-Fi
// never cross-throttles concurrent students while blocking credential brute-forcing.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skipSuccessfulRequests: true,
  keyGenerator: authRateLimitKeyGenerator,
  validate: { keyGeneratorIpFallback: false },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.setHeader('Retry-After', '60');
    res.status(429).json({
      message: 'Too many failed login attempts. Please wait and try again.',
    });
  },
});
