import crypto from 'crypto';

/**
 * Generates a cryptographically random 6-digit OTP code (leading zeros allowed).
 */
export function generateCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

/**
 * Hashes an email and 6-digit code together using HMAC-SHA256 with JWT_SECRET.
 * Plain verification codes are never stored in the database.
 */
export function hashCode(email, code) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('Server configuration error.');
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const normalizedCode = String(code).trim();

  return crypto
    .createHmac('sha256', secret)
    .update(`${normalizedEmail}:${normalizedCode}`)
    .digest('hex');
}

/**
 * Compares a submitted code against the stored HMAC-SHA256 hash using timingSafeEqual.
 */
export function verifyCode(email, code, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') {
    return false;
  }

  const expectedHash = hashCode(email, code);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  const storedBuf = Buffer.from(storedHash, 'hex');

  // timingSafeEqual throws if buffer lengths differ; SHA-256 hex is always 32 bytes
  if (expectedBuf.length !== storedBuf.length || expectedBuf.length !== 32) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, storedBuf);
}
