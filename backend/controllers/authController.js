import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import PendingVerification from '../models/PendingVerification.js';
import generateToken from '../utils/generateToken.js';
import { getAuthCookieOptions, getClearCookieOptions } from '../utils/cookieConfig.js';
import { generateCode, hashCode, verifyCode } from '../utils/otp.js';
import sendVerificationEmail from '../utils/sendEmail.js';

// Pre-computed bcrypt hash with cost 10 for timing-safe login comparison.
// When an email does not exist in the database, we compare against this dummy hash
// so the request takes the exact same time (~80-100ms) as a real password check,
// preventing attackers from discovering registered emails through timing differences.
const DUMMY_HASH = '$2b$10$e1cZc/qXyQj.p2mN1bJ4xea7W1J49vE7o7pI9wVv.o7H2tS1kX2mG';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const REG_VERIFIED_COOKIE_MS = 15 * 60 * 1000; // 15 minutes to finish setting password
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_VERIFY_ATTEMPTS = 5;

const GENERIC_REGISTER_MESSAGE = 'Verification code is sent to your Gmail.';
const GENERIC_VERIFY_ERROR = 'Invalid or expired verification code.';
const TOO_MANY_ATTEMPTS_ERROR =
  'Too many failed attempts. Please request a new verification code.';
const GENERIC_RESEND_MESSAGE =
  'If an unverified account exists for this email, a verification code has been sent.';

// Helper: sends or resends a pre-registration OTP for an email BEFORE entering a password
async function issuePreRegistrationOtp(cleanEmail) {
  const existingUser = await User.findOne({ email: cleanEmail });

  // Verified accounts and admin accounts cannot be re-registered; return generic success and send nothing
  if (existingUser && (existingUser.emailVerified === true || existingUser.role === 'admin')) {
    return { status: 200, body: { message: GENERIC_REGISTER_MESSAGE } };
  }

  const pending = await PendingVerification.findOne({ email: cleanEmail });
  if (
    pending &&
    pending.lastSentAt &&
    Date.now() - pending.lastSentAt.getTime() < RESEND_COOLDOWN_MS
  ) {
    return {
      status: 429,
      body: { message: 'Please wait 60 seconds before requesting another verification code.' },
    };
  }

  const code = generateCode();
  const codeHash = hashCode(cleanEmail, code);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await PendingVerification.findOneAndUpdate(
    { email: cleanEmail },
    {
      $set: {
        codeHash,
        expiresAt,
        attempts: 0,
        lastSentAt: now,
      },
    },
    { upsert: true, new: true }
  );

  try {
    await sendVerificationEmail(cleanEmail, code);
  } catch {
    // Nothing was sent, so release the 60-second cooldown and allow an immediate retry
    await PendingVerification.updateOne({ email: cleanEmail, lastSentAt: now }, { $set: { lastSentAt: null } });
    return {
      status: 502,
      body: { message: 'Unable to send verification email. Please try again later.' },
    };
  }

  return { status: 200, body: { message: GENERIC_REGISTER_MESSAGE } };
}

// POST /api/auth/start-registration
export async function startRegistration(req, res, next) {
  try {
    const cleanEmail = req.body.email.toLowerCase().trim();
    const result = await issuePreRegistrationOtp(cleanEmail);
    return res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/resend-registration-code
export async function resendRegistrationCode(req, res, next) {
  try {
    const cleanEmail = req.body.email.toLowerCase().trim();
    const result = await issuePreRegistrationOtp(cleanEmail);
    return res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/confirm-registration-email
export async function confirmRegistrationEmail(req, res, next) {
  try {
    const cleanEmail = req.body.email.toLowerCase().trim();
    const cleanCode = req.body.code.trim();

    const pending = await PendingVerification.findOne({ email: cleanEmail });

    if (!pending) {
      return res.status(400).json({ message: GENERIC_VERIFY_ERROR });
    }

    if ((pending.attempts || 0) >= MAX_VERIFY_ATTEMPTS) {
      await PendingVerification.updateOne(
        { _id: pending._id },
        { $set: { codeHash: null } }
      );
      return res.status(429).json({ message: TOO_MANY_ATTEMPTS_ERROR });
    }

    if (
      !pending.codeHash ||
      !pending.expiresAt ||
      pending.expiresAt.getTime() <= Date.now()
    ) {
      return res.status(400).json({ message: GENERIC_VERIFY_ERROR });
    }

    const codeMatches = verifyCode(cleanEmail, cleanCode, pending.codeHash);

    if (!codeMatches) {
      // Atomically increment wrong-attempt counter; lock after 5 failed tries
      const updated = await PendingVerification.findOneAndUpdate(
        {
          _id: pending._id,
          attempts: { $lt: MAX_VERIFY_ATTEMPTS },
        },
        { $inc: { attempts: 1 } },
        { new: true }
      );

      if (!updated || updated.attempts >= MAX_VERIFY_ATTEMPTS) {
        await PendingVerification.updateOne(
          { _id: pending._id, attempts: { $gte: MAX_VERIFY_ATTEMPTS } },
          { $set: { codeHash: null } }
        );
        return res.status(429).json({ message: TOO_MANY_ATTEMPTS_ERROR });
      }

      return res.status(400).json({ message: GENERIC_VERIFY_ERROR });
    }

    // Atomically consume the one-time code
    const consumed = await PendingVerification.findOneAndUpdate(
      {
        _id: pending._id,
        codeHash: pending.codeHash,
        expiresAt: { $gt: new Date() },
        attempts: { $lt: MAX_VERIFY_ATTEMPTS },
      },
      {
        $set: {
          codeHash: null,
          attempts: 0,
        },
      },
      { new: true }
    );

    if (!consumed) {
      return res.status(400).json({ message: GENERIC_VERIFY_ERROR });
    }

    // Issue a short-lived httpOnly cookie proving this email was verified (survives phone app switches)
    const regToken = jwt.sign(
      { email: cleanEmail, purpose: 'register' },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    res.cookie('reg_verified', regToken, {
      ...getAuthCookieOptions(),
      maxAge: REG_VERIFIED_COOKIE_MS,
    });

    return res.json({
      verified: true,
      email: cleanEmail,
      message: 'Email verified! Please set your password to finish creating your account.',
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/register (completes account creation AFTER email is verified)
export async function registerUser(req, res, next) {
  try {
    const { name, email, phone, password, role } = req.body;

    // Only "user" and "owner" may be chosen at registration; reject/ignore anything else (e.g. "admin")
    const safeRole = role === 'owner' ? 'owner' : role === 'user' ? 'user' : null;
    if (!safeRole) {
      return res.status(400).json({ message: 'Account type must be user or owner.' });
    }

    const cleanName = name.trim();
    const cleanEmail = email.toLowerCase().trim();
    const cleanPhone = phone ? phone.trim() : '';

    // Verify the short-lived httpOnly pre-registration verification cookie
    const regToken = req.cookies?.reg_verified;
    if (!regToken) {
      return res.status(403).json({
        needsEmailFirst: true,
        message: 'Please verify your email before setting your password.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(regToken, process.env.JWT_SECRET);
    } catch {
      return res.status(403).json({
        needsEmailFirst: true,
        message: 'Email verification expired. Please verify your email again.',
      });
    }

    if (!decoded || decoded.purpose !== 'register' || decoded.email !== cleanEmail) {
      return res.status(403).json({
        needsEmailFirst: true,
        message: 'Please verify this email address first.',
      });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing && (existing.emailVerified === true || existing.role === 'admin')) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Hash the password with bcrypt (cost 10 = standard secure work factor)
    const passwordHash = await bcrypt.hash(password, 10);

    let user;
    if (existing && !existing.emailVerified) {
      // Unverified pending account -> replace pending details and mark verified
      existing.name = cleanName;
      existing.phone = cleanPhone;
      existing.passwordHash = passwordHash;
      existing.role = safeRole;
      existing.emailVerified = true;
      existing.verificationCodeHash = null;
      existing.verificationExpires = null;
      existing.verificationAttempts = 0;
      user = await existing.save();
    } else {
      user = await User.create({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        passwordHash,
        role: safeRole,
        emailVerified: true,
      });
    }

    await PendingVerification.deleteOne({ email: cleanEmail });
    res.clearCookie('reg_verified', getClearCookieOptions());

    generateToken(res, user);

    return res.status(201).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/verify-email (for existing unverified accounts redirected from login)
export async function verifyEmail(req, res, next) {
  try {
    const cleanEmail = req.body.email.toLowerCase().trim();
    const cleanCode = req.body.code.trim();

    const user = await User.findOne({ email: cleanEmail }).select(
      '+verificationCodeHash +verificationExpires +verificationAttempts'
    );

    if (!user) {
      return res.status(400).json({ message: GENERIC_VERIFY_ERROR });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ message: 'Your account is suspended.' });
    }

    if (user.emailVerified === true) {
      return res.status(400).json({ message: GENERIC_VERIFY_ERROR });
    }

    if ((user.verificationAttempts || 0) >= MAX_VERIFY_ATTEMPTS) {
      await User.updateOne(
        { _id: user._id },
        { $set: { verificationCodeHash: null, verificationExpires: null } }
      );
      return res.status(429).json({ message: TOO_MANY_ATTEMPTS_ERROR });
    }

    if (
      !user.verificationCodeHash ||
      !user.verificationExpires ||
      user.verificationExpires.getTime() <= Date.now()
    ) {
      return res.status(400).json({ message: GENERIC_VERIFY_ERROR });
    }

    const codeMatches = verifyCode(cleanEmail, cleanCode, user.verificationCodeHash);

    if (!codeMatches) {
      // Atomically increment failed attempts; cap at MAX_VERIFY_ATTEMPTS
      const updated = await User.findOneAndUpdate(
        {
          _id: user._id,
          emailVerified: false,
          verificationAttempts: { $lt: MAX_VERIFY_ATTEMPTS },
        },
        { $inc: { verificationAttempts: 1 } },
        { new: true }
      ).select('+verificationAttempts');

      if (!updated || updated.verificationAttempts >= MAX_VERIFY_ATTEMPTS) {
        await User.updateOne(
          { _id: user._id, verificationAttempts: { $gte: MAX_VERIFY_ATTEMPTS } },
          { $set: { verificationCodeHash: null, verificationExpires: null } }
        );
        return res.status(429).json({ message: TOO_MANY_ATTEMPTS_ERROR });
      }

      return res.status(400).json({ message: GENERIC_VERIFY_ERROR });
    }

    // Atomically mark verified and clear one-time OTP fields
    const verifiedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        emailVerified: false,
        status: 'active',
        verificationCodeHash: user.verificationCodeHash,
        verificationExpires: { $gt: new Date() },
        verificationAttempts: { $lt: MAX_VERIFY_ATTEMPTS },
      },
      {
        $set: {
          emailVerified: true,
          verificationCodeHash: null,
          verificationExpires: null,
          verificationAttempts: 0,
        },
      },
      { new: true }
    );

    if (!verifiedUser) {
      return res.status(400).json({ message: GENERIC_VERIFY_ERROR });
    }

    // Log the user in using the exact same token/cookie helper as loginUser
    generateToken(res, verifiedUser);

    return res.json({
      user: {
        id: verifiedUser._id,
        name: verifiedUser.name,
        email: verifiedUser.email,
        phone: verifiedUser.phone,
        role: verifiedUser.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/resend-code (for existing unverified accounts redirected from login)
export async function resendCode(req, res, next) {
  try {
    const cleanEmail = req.body.email.toLowerCase().trim();

    const user = await User.findOne({ email: cleanEmail }).select('+verificationLastSentAt');

    // Non-existent, already verified, or admin accounts return the same generic message and send nothing
    if (!user || user.emailVerified === true || user.role === 'admin' || user.status !== 'active') {
      return res.json({ message: GENERIC_RESEND_MESSAGE });
    }

    if (
      user.verificationLastSentAt &&
      Date.now() - user.verificationLastSentAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      return res.status(429).json({
        message: 'Please wait 60 seconds before requesting another verification code.',
      });
    }

    const code = generateCode();
    const codeHash = hashCode(cleanEmail, code);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await User.updateOne(
      { _id: user._id, emailVerified: false },
      {
        $set: {
          verificationCodeHash: codeHash,
          verificationExpires: expiresAt,
          verificationAttempts: 0,
          verificationLastSentAt: now,
        },
      }
    );

    try {
      await sendVerificationEmail(cleanEmail, code);
    } catch {
      // Nothing was sent, so release the 60-second cooldown and allow an immediate retry
      await User.updateOne({ _id: user._id, verificationLastSentAt: now }, { $set: { verificationLastSentAt: null } });
      return res.status(502).json({
        message: 'Unable to send verification email. Please try again later.',
      });
    }

    return res.json({ message: GENERIC_RESEND_MESSAGE });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/login
export async function loginUser(req, res, next) {
  try {
    const { email, password } = req.body;

    // passwordHash has select: false on the model, so we explicitly select it here
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');

    // Always run bcrypt.compare to maintain constant-time response and prevent user enumeration
    const targetHash = user ? user.passwordHash : DUMMY_HASH;
    const passwordOk = await bcrypt.compare(password, targetHash);

    if (!user || !passwordOk) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ message: 'Your account is suspended.' });
    }

    // Admin accounts skip verification; existing users without emailVerified are treated as unverified
    if (user.role !== 'admin' && user.emailVerified !== true) {
      return res.status(403).json({
        needsVerification: true,
        message: 'Please verify your email',
      });
    }

    generateToken(res, user);

    res.json({
      user: { id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role },
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/logout
export function logoutUser(req, res) {
  res.clearCookie('token', getClearCookieOptions());
  res.json({ message: 'Logged out.' });
}

// GET /api/auth/me  (protect middleware has already verified the cookie)
export function getMe(req, res) {
  const user = req.user;
  res.json({
    user: { id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role },
  });
}