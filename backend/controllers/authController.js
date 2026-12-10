import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';
import { getClearCookieOptions } from '../utils/cookieConfig.js';

// Pre-computed bcrypt hash with cost 10 for timing-safe login comparison.
// When an email does not exist in the database, we compare against this dummy hash
// so the request takes the exact same time (~80-100ms) as a real password check,
// preventing attackers from discovering registered emails through timing differences.
const DUMMY_HASH = '$2b$10$e1cZc/qXyQj.p2mN1bJ4xea7W1J49vE7o7pI9wVv.o7H2tS1kX2mG';

// POST /api/auth/register
export async function registerUser(req, res, next) {
  try {
    const { name, email, phone, password, role } = req.body;

    // Only "user" and "owner" may be chosen at registration; reject anything else (e.g. "admin")
    const safeRole = role === 'owner' ? 'owner' : role === 'user' ? 'user' : null;
    if (!safeRole) {
      return res.status(400).json({ message: 'Account type must be user or owner.' });
    }

    const cleanName = name.trim();
    const cleanEmail = email.toLowerCase().trim();
    const cleanPhone = phone ? phone.trim() : '';

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Hash the password with bcrypt (cost 10 = standard secure work factor)
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash,
      role: safeRole,
      emailVerified: true,
    });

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
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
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
