import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { Request } from 'express';

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 AI requests per minute per authenticated user/IP
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    if (req.user?._id) {
      return `user:${req.user._id.toString()}`;
    }
    return ipKeyGenerator(req.ip || '127.0.0.1');
  },
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many AI requests. Please wait a moment before trying again.',
      },
    });
  },
});
