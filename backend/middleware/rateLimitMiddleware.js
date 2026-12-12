import { rateLimit } from 'express-rate-limit';

// Limit repeated failed auth attempts while allowing legitimate users on shared Wi-Fi
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 15, // Max 15 failed attempts per IP per window
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many failed attempts. Please wait 15 minutes and try again.',
  },
});
