import prisma from '../prisma.js';

function intEnv(name, fallback) {
  const val = Number.parseInt(process.env[name] || '', 10);
  return Number.isFinite(val) && val > 0 ? val : fallback;
}

export function getSecurityLimits() {
  return {
    loginMaxAttempts: intEnv('LOGIN_MAX_ATTEMPTS', 5),
    loginWindowMs: intEnv('LOGIN_WINDOW_MINUTES', 15) * 60 * 1000,
    loginLockoutMs: intEnv('LOGIN_LOCKOUT_MINUTES', 15) * 60 * 1000,

    otpMaxRequests: intEnv('OTP_MAX_REQUESTS', 5),
    otpMaxFailedAttempts: intEnv('OTP_MAX_FAILED_ATTEMPTS', 5),
    otpWindowMs: intEnv('OTP_WINDOW_MINUTES', 15) * 60 * 1000,
    otpLockoutMs: intEnv('OTP_LOCKOUT_MINUTES', 15) * 60 * 1000,

    forgotPasswordMaxRequests: intEnv('FORGOT_PASSWORD_MAX_REQUESTS', 5),
    forgotPasswordWindowMs: intEnv('FORGOT_PASSWORD_WINDOW_MINUTES', 15) * 60 * 1000,
    forgotPasswordLockoutMs: intEnv('FORGOT_PASSWORD_LOCKOUT_MINUTES', 15) * 60 * 1000,
  };
}

export function normalizeThrottleKey(scope, identifier) {
  const clean = String(identifier || 'anonymous').trim().toLowerCase();
  return `${scope}:${clean}`;
}

export async function checkThrottleLock({ key }) {
  const record = await prisma.securityThrottle.findUnique({ where: { key } });
  if (!record) return { locked: false, retryAfterSeconds: 0, attempts: 0 };

  const now = Date.now();
  if (record.lockedUntil && record.lockedUntil.getTime() > now) {
    return {
      locked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((record.lockedUntil.getTime() - now) / 1000)),
      attempts: record.attempts,
    };
  }

  return { locked: false, retryAfterSeconds: 0, attempts: record.attempts };
}

/**
 * Atomically records a failed attempt or request consumption inside a DB transaction.
 * Locks the key temporarily once threshold is reached.
 */
export async function recordThrottleAttempt({
  key,
  scope,
  maxAttempts,
  windowMs,
  lockoutMs,
  auditEmail = 'system-security',
  ip = null,
}) {
  const now = new Date();
  const windowCutoff = new Date(now.getTime() - windowMs);

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.securityThrottle.findUnique({ where: { key } });

    if (!existing) {
      const shouldLock = maxAttempts <= 1;
      const lockedUntil = shouldLock ? new Date(now.getTime() + lockoutMs) : null;
      const created = await tx.securityThrottle.create({
        data: {
          key,
          scope,
          attempts: 1,
          windowStart: now,
          lockedUntil,
        },
      });
      return {
        record: created,
        locked: shouldLock,
        newlyLocked: shouldLock,
        retryAfterSeconds: shouldLock ? Math.ceil(lockoutMs / 1000) : 0,
      };
    }

    // If currently locked, keep lock intact
    if (existing.lockedUntil && existing.lockedUntil.getTime() > now.getTime()) {
      return {
        record: existing,
        locked: true,
        newlyLocked: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.lockedUntil.getTime() - now.getTime()) / 1000)),
      };
    }

    // Reset window if expired or if previous lockout has expired
    const windowExpired = existing.windowStart < windowCutoff;
    const previousLockExpired = existing.lockedUntil && existing.lockedUntil.getTime() <= now.getTime();

    if (windowExpired || previousLockExpired) {
      const shouldLock = maxAttempts <= 1;
      const lockedUntil = shouldLock ? new Date(now.getTime() + lockoutMs) : null;
      const reset = await tx.securityThrottle.update({
        where: { key },
        data: {
          attempts: 1,
          windowStart: now,
          lockedUntil,
        },
      });
      return {
        record: reset,
        locked: shouldLock,
        newlyLocked: shouldLock,
        retryAfterSeconds: shouldLock ? Math.ceil(lockoutMs / 1000) : 0,
      };
    }

    // Atomic increment within active window
    const updated = await tx.securityThrottle.update({
      where: { key },
      data: { attempts: { increment: 1 } },
    });

    if (updated.attempts >= maxAttempts) {
      const lockedUntil = new Date(now.getTime() + lockoutMs);
      const lockedRec = await tx.securityThrottle.update({
        where: { key },
        data: { lockedUntil },
      });
      return {
        record: lockedRec,
        locked: true,
        newlyLocked: true,
        retryAfterSeconds: Math.ceil(lockoutMs / 1000),
      };
    }

    return {
      record: updated,
      locked: false,
      newlyLocked: false,
      retryAfterSeconds: 0,
    };
  });

  if (result.newlyLocked) {
    await prisma.auditLog
      .create({
        data: {
          userEmail: auditEmail,
          action: 'SECURITY_ACCOUNT_LOCKED',
          entity: 'SECURITY_THROTTLE',
          entityId: result.record.id,
          details: JSON.stringify({
            scope,
            attempts: result.record.attempts,
            retryAfterSeconds: result.retryAfterSeconds,
          }),
          ipAddress: ip,
        },
      })
      .catch(() => {});
  }

  return result;
}

/**
 * Consume a request quota (for OTP send / forgot-password) — checks lock first, then increments.
 */
export async function consumeRequestQuota(params) {
  const lockState = await checkThrottleLock({ key: params.key });
  if (lockState.locked) {
    return {
      allowed: false,
      retryAfterSeconds: lockState.retryAfterSeconds,
    };
  }

  const res = await recordThrottleAttempt(params);
  // Allow up to maxAttempts requests; lock triggers on the (maxAttempts + 1)th or once threshold hit
  if (res.record.attempts > params.maxAttempts) {
    return {
      allowed: false,
      retryAfterSeconds: res.retryAfterSeconds,
    };
  }
  return {
    allowed: true,
    remaining: Math.max(0, params.maxAttempts - res.record.attempts),
  };
}

export async function resetThrottle({ key }) {
  await prisma.securityThrottle
    .updateMany({
      where: { key },
      data: { attempts: 0, lockedUntil: null, windowStart: new Date() },
    })
    .catch(() => {});
}
