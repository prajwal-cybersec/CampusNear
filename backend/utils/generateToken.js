import jwt from 'jsonwebtoken';
import { getAuthCookieOptions } from './cookieConfig.js';

// Creates a signed JWT and stores it in a secured httpOnly cookie
function generateToken(res, user) {
  const token = jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.cookie('token', token, getAuthCookieOptions());
}

export default generateToken;
