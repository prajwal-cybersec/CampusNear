import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { getClearCookieOptions } from '../utils/cookieConfig.js';

// Admin and suspended accounts cannot be reset from the website
const canReset = (user) => Boolean(user) && user.status === 'active' && user.role !== 'admin';

// POST /api/auth/reset-password
export async function resetPassword(req, res, next) {
  try {
    const email = req.body.email.toLowerCase().trim();
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ message: 'No account found with this email address.' });
    }

    if (user.role === 'admin') {
      return res.status(403).json({ message: 'Admin passwords cannot be reset from the website.' });
    }

    if (!canReset(user)) {
      return res.status(403).json({ message: 'Your account is suspended.' });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 10);
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordHash,
          passwordChangedAt: new Date(),
          emailVerified: true,
        },
      }
    );

    res.clearCookie('token', getClearCookieOptions());
    return res.json({ message: 'Password updated! Please log in with your new password.' });
  } catch (error) {
    next(error);
  }
}
