import crypto from 'node:crypto';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';

dotenv.config();

const rawSecret = process.env.JWT_SECRET ? process.env.JWT_SECRET.trim() : '';

if (process.env.NODE_ENV === 'production' && rawSecret.length < 32) {
  throw new Error(
    '[SECURITY FATAL] JWT_SECRET must be configured with at least 32 characters in production.'
  );
}

export const JWT_SECRET =
  rawSecret || crypto.randomBytes(32).toString('hex');

export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
export const JWT_ISSUER = process.env.JWT_ISSUER || 'shloka-yatra-api';
export const JWT_AUDIENCE = process.env.JWT_AUDIENCE || 'shloka-yatra-clients';

export function signAppToken(payload, options = {}) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: options.expiresIn || JWT_EXPIRES_IN,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    ...options,
  });
}

export function verifyAppToken(token, options = {}) {
  return jwt.verify(token, JWT_SECRET, {
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    ...options,
  });
}

export function signBookingAccessToken(booking) {
  return signAppToken(
    {
      purpose: 'BOOKING_ACCESS',
      bookingId: booking.id,
      bookingReference: booking.bookingReference,
    },
    { expiresIn: '24h' }
  );
}

export function verifyBookingAccessToken(token, booking) {
  if (!token || !booking) return false;
  try {
    const decoded = verifyAppToken(token);
    return (
      decoded.purpose === 'BOOKING_ACCESS' &&
      decoded.bookingId === booking.id &&
      decoded.bookingReference === booking.bookingReference
    );
  } catch {
    return false;
  }
}

export default {
  JWT_SECRET,
  JWT_EXPIRES_IN,
  JWT_ISSUER,
  JWT_AUDIENCE,
  signAppToken,
  verifyAppToken,
  signBookingAccessToken,
  verifyBookingAccessToken,
};
