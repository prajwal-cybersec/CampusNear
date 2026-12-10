import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Guard 1: the person must be logged in
export async function protect(req, res, next) {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ message: 'Not logged in.' });
    }

    // Throws an error if the token is fake or expired
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Load the user fresh from the database so role/status changes apply at once
    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists.' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ message: 'Your account is suspended.' });
    }
    // A password reset signs out every login created before it
    if (user.passwordChangedAt && decoded.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
      return res.status(401).json({ message: 'Session expired. Please log in again.' });
    }

    req.user = user; // later code can read who is logged in
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Session expired. Please log in again.' });
  }
}

// Guard 2: the logged-in person must have one of the allowed roles
export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to do this.' });
    }
    next();
  };
}