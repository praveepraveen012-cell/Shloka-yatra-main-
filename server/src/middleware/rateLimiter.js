import { checkThrottleLock, recordThrottleAttempt, normalizeThrottleKey } from '../services/securityThrottle.service.js';

/**
 * Persistent DB-backed IP rate limiting middleware.
 * Uses req.ip (governed by Express 'trust proxy') and never trusts arbitrary X-Forwarded-For headers.
 */
export function rateLimiter({
  windowMs = 60000,
  max = 60,
  message = 'Too many requests, please try again later.',
  scope = 'IP_LIMIT',
} = {}) {
  return async (req, res, next) => {
    try {
      const ip = req.ip || req.socket?.remoteAddress || 'unknown-ip';
      const routeKey = `${ip}:${req.baseUrl || req.path}`;
      const key = normalizeThrottleKey(scope, routeKey);

      const lockState = await checkThrottleLock({ key });
      if (lockState.locked) {
        res.setHeader('Retry-After', lockState.retryAfterSeconds);
        return res.status(429).json({
          error: message,
          retryAfterSeconds: lockState.retryAfterSeconds,
        });
      }

      const result = await recordThrottleAttempt({
        key,
        scope,
        maxAttempts: max,
        windowMs,
        lockoutMs: windowMs,
        ip,
      });

      const remaining = Math.max(0, max - result.record.attempts);
      res.setHeader('X-RateLimit-Limit', max);
      res.setHeader('X-RateLimit-Remaining', remaining);

      if (result.record.attempts > max) {
        res.setHeader('Retry-After', result.retryAfterSeconds || Math.ceil(windowMs / 1000));
        return res.status(429).json({
          error: message,
          retryAfterSeconds: result.retryAfterSeconds || Math.ceil(windowMs / 1000),
        });
      }

      next();
    } catch (err) {
      // Fail open only if throttle storage encounters transient unexpected error, log warning
      console.warn('Rate limiter warning:', err?.message || err);
      next();
    }
  };
}
