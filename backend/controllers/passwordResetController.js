import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { getAuthCookieOptions, getClearCookieOptions } from '../utils/cookieConfig.js';
import { generateCode, hashCode, verifyCode } from '../utils/otp.js';
import sendVerificationEmail from '../utils/sendEmail.js';

const CODE_TTL_MS = 10 * 60 * 1000;
const SET_PASSWORD_MS = 10 * 60 * 1000;
const COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

const SENT_MESSAGE = 'If an account exists for this email, a reset code has been sent.';
const BAD_CODE_MESSAGE = 'Invalid or expired verification code.';
const EXPIRED_MESSAGE = 'Reset session expired. Please request a new code.';

// Keeps reset codes separate from sign-up verification codes
const codeKey = (email) => `reset:${email}`;

// Changes whenever the password changes, so each reset cookie works only once
const passwordFingerprint = (passwordHash) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(passwordHash).digest('hex');

// Admin and suspended accounts cannot be reset from the website
const canReset = (user) => Boolean(user) && user.status === 'active' && user.role !== 'admin';

// POST /api/auth/forgot-password
export async function forgotPassword(req, res, next) {
  try {
    const email = req.body.email.toLowerCase().trim();
    const user = await User.findOne({ email }).select('+resetLastSentAt');
    const coolingDown =
      user?.resetLastSentAt && Date.now() - user.resetLastSentAt.getTime() < COOLDOWN_MS;

    if (canReset(user) && !coolingDown) {
      const code = generateCode();
      const now = new Date();

      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            resetCodeHash: hashCode(codeKey(email), code),
            resetCodeExpires: new Date(now.getTime() + CODE_TTL_MS),
            resetAttempts: 0,
            resetLastSentAt: now,
          },
        }
      );

      // Not awaited: the reply must not reveal whether the account exists
      sendVerificationEmail(email, code, 'password reset').catch(() =>
        User.updateOne({ _id: user._id, resetLastSentAt: now }, { $set: { resetLastSentAt: null } })
          .catch((error) => console.error(`[reset] ${error.message}`))
      );
    }

    return res.json({ message: SENT_MESSAGE });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/verify-reset-code
export async function verifyResetCode(req, res, next) {
  try {
    const email = req.body.email.toLowerCase().trim();
    const code = req.body.code.trim();

    const found = await User.findOne({ email }).select('+resetCodeHash +resetCodeExpires');
    if (!canReset(found) || !found.resetCodeHash || !(found.resetCodeExpires > new Date())) {
      return res.status(400).json({ message: BAD_CODE_MESSAGE });
    }

    // Count this attempt first, so parallel guesses cannot exceed the limit
    const counted = await User.findOneAndUpdate(
      { _id: found._id, resetAttempts: { $lt: MAX_ATTEMPTS } },
      { $inc: { resetAttempts: 1 } },
      { new: true }
    );
    if (!counted) {
      return res.status(429).json({ message: 'Too many failed attempts. Please request a new code.' });
    }

    if (!verifyCode(codeKey(email), code, found.resetCodeHash)) {
      return res.status(400).json({ message: BAD_CODE_MESSAGE });
    }

    // Use up the code
    const user = await User.findOneAndUpdate(
      { _id: found._id, resetCodeHash: found.resetCodeHash },
      { $set: { resetCodeHash: null, resetCodeExpires: null, resetAttempts: 0 } },
      { new: true }
    ).select('+passwordHash');
    if (!user) {
      return res.status(400).json({ message: BAD_CODE_MESSAGE });
    }

    const token = jwt.sign(
      { email, purpose: 'reset', v: passwordFingerprint(user.passwordHash) },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );
    res.cookie('reset_verified', token, { ...getAuthCookieOptions(), maxAge: SET_PASSWORD_MS });

    return res.json({ verified: true });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/reset-password
export async function resetPassword(req, res, next) {
  try {
    const email = req.body.email.toLowerCase().trim();

    let decoded;
    try {
      decoded = jwt.verify(req.cookies?.reset_verified || '', process.env.JWT_SECRET);
    } catch {
      return res.status(403).json({ restart: true, message: EXPIRED_MESSAGE });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (
      decoded.purpose !== 'reset' ||
      decoded.email !== email ||
      !canReset(user) ||
      decoded.v !== passwordFingerprint(user.passwordHash)
    ) {
      return res.status(403).json({ restart: true, message: EXPIRED_MESSAGE });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 10);
    const updated = await User.findOneAndUpdate(
      { _id: user._id, passwordHash: user.passwordHash },
      // The emailed code proved ownership, so the address counts as verified too
      { $set: { passwordHash, passwordChangedAt: new Date(), emailVerified: true } },
      { new: true }
    );
    if (!updated) {
      return res.status(403).json({ restart: true, message: EXPIRED_MESSAGE });
    }

    res.clearCookie('reset_verified', getClearCookieOptions());
    res.clearCookie('token', getClearCookieOptions());
    return res.json({ message: 'Password changed. Please log in with your new password.' });
  } catch (error) {
    next(error);
  }
}