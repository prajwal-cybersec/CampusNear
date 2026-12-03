import { getAllowedOrigins, isLocalDevOrigin } from '../utils/allowedOrigins.js';

// Protects state-changing routes against Cross-Site Request Forgery (CSRF).
// When cookies use sameSite: 'none' in production, browsers include the cookie on cross-site requests.
// This middleware inspects the Origin and Referer headers on POST, PUT, PATCH, and DELETE requests
// to ensure they originate from the trusted frontend (CLIENT_URL).

export default function verifyOrigin(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  const allowedOrigins = getAllowedOrigins();
  const requestOrigin = req.headers.origin ? req.headers.origin.replace(/\/+$/, '') : null;
  const requestReferer = req.headers.referer ? req.headers.referer.replace(/\/+$/, '') : null;

  // In production, an Origin or Referer header MUST be present and MUST match CLIENT_URL
  if (process.env.NODE_ENV === 'production') {
    if (requestOrigin) {
      if (!allowedOrigins.includes(requestOrigin)) {
        return res.status(403).json({ message: 'Cross-origin request blocked.' });
      }
      return next();
    }

    if (requestReferer) {
      let refererOrigin = '';
      try {
        refererOrigin = new URL(requestReferer).origin;
      } catch {
        refererOrigin = '';
      }
      if (!allowedOrigins.includes(refererOrigin)) {
        return res.status(403).json({ message: 'Cross-origin request blocked.' });
      }
      return next();
    }

    return res.status(403).json({ message: 'Cross-origin request blocked: missing origin.' });
  }

  // In local development, allow any localhost/127.0.0.1/192.168.* port or matching CLIENT_URL
  if (requestOrigin) {
    if (!isLocalDevOrigin(requestOrigin) && !allowedOrigins.includes(requestOrigin)) {
      return res.status(403).json({ message: 'Cross-origin request blocked.' });
    }
  }

  next();
}
