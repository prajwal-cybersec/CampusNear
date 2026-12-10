import express from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { body } from 'express-validator';
import {
  startRegistration,
  confirmRegistrationEmail,
  resendRegistrationCode,
  registerUser,
  verifyEmail,
  resendCode,
  loginUser,
  logoutUser,
  getMe,
} from '../controllers/authController.js';
import {
  forgotPassword,
  verifyResetCode,
  resetPassword,
} from '../controllers/passwordResetController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

// Helper to build an email key safely (falls back to IPv6-safe IP key if email is missing/non-string)
function emailRateLimitKey(req) {
  if (typeof req.body?.email === 'string') {
    const clean = req.body.email.trim().toLowerCase();
    if (clean) return `email:${clean}`;
  }
  return ipKeyGenerator(req.ip || '127.0.0.1');
}

function createEmailIpLimiter(max, message) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
  });
}

function createPerEmailLimiter(max, message) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    keyGenerator: emailRateLimitKey,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
  });
}

// Strict rate limit: max 10 register/login attempts per 15 minutes per IP
const authLimiter = createEmailIpLimiter(10, 'Too many attempts. Please try again in 15 minutes.');

// Rate limits on code guessing (5 attempts / 15 min per IP and per email)
const confirmRegIpLimiter = createEmailIpLimiter(5, 'Too many verification attempts. Please try again in 15 minutes.');
const confirmRegEmailLimiter = createPerEmailLimiter(5, 'Too many verification attempts for this email. Please try again in 15 minutes.');
const verifyIpLimiter = createEmailIpLimiter(5, 'Too many verification attempts. Please try again in 15 minutes.');
const verifyEmailLimiter = createPerEmailLimiter(5, 'Too many verification attempts for this email. Please try again in 15 minutes.');
const resetCodeIpLimiter = createEmailIpLimiter(5, 'Too many verification attempts. Please try again in 15 minutes.');
const resetCodeEmailLimiter = createPerEmailLimiter(5, 'Too many verification attempts for this email. Please try again in 15 minutes.');
const resetPasswordLimiter = createEmailIpLimiter(10, 'Too many attempts. Please try again in 15 minutes.');

// Validation rules for user registration (completes after email verification)
const registerValidation = [
  body('name')
    .isString()
    .withMessage('Name must be at least 2 characters.')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .isString()
    .withMessage('Enter a valid email address.')
    .trim()
    .toLowerCase()
    .isLength({ min: 3, max: 254 })
    .withMessage('Enter a valid email address.')
    .isEmail()
    .withMessage('Enter a valid email address.'),
  body('phone')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Phone must be exactly 10 digits.')
    .trim()
    .matches(/^\d{10}$/)
    .withMessage('Phone must be exactly 10 digits.'),
  body('password')
    .isString()
    .withMessage('Password must be at least 8 characters.')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be between 8 and 128 characters.'),
  body('role')
    .isString()
    .withMessage('Account type must be user or owner.')
    .isIn(['user', 'owner'])
    .withMessage('Account type must be user or owner.'),
];

// Validation rules for user login
const loginValidation = [
  body('email')
    .isString()
    .withMessage('Invalid email or password.')
    .trim()
    .toLowerCase()
    .isLength({ min: 3, max: 254 })
    .withMessage('Invalid email or password.')
    .isEmail()
    .withMessage('Invalid email or password.'),
  body('password')
    .isString()
    .withMessage('Invalid email or password.')
    .notEmpty()
    .withMessage('Email and password are required.'),
];

// Validation rules for verifying a 6-digit email code
const verifyEmailValidation = [
  body('email')
    .isString()
    .withMessage('Invalid or expired verification code.')
    .trim()
    .toLowerCase()
    .isLength({ min: 3, max: 254 })
    .withMessage('Invalid or expired verification code.')
    .isEmail()
    .withMessage('Invalid or expired verification code.'),
  body('code')
    .isString()
    .withMessage('Verification code must be 6 digits.')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Verification code must be 6 digits.'),
];

// Validation rules for requesting/resending a verification code
const emailOnlyValidation = [
  body('email')
    .isString()
    .withMessage('Enter a valid email address.')
    .trim()
    .toLowerCase()
    .isLength({ min: 3, max: 254 })
    .withMessage('Enter a valid email address.')
    .isEmail()
    .withMessage('Enter a valid email address.'),
];

// Validation rules for setting a new password
const resetPasswordValidation = [
  ...emailOnlyValidation,
  body('password')
    .isString()
    .withMessage('Password must be at least 8 characters.')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be between 8 and 128 characters.'),
];

// Email-first registration routes
router.post('/start-registration', validate(emailOnlyValidation), startRegistration);
router.post('/confirm-registration-email', confirmRegIpLimiter, confirmRegEmailLimiter, validate(verifyEmailValidation), confirmRegistrationEmail);
router.post('/resend-registration-code', validate(emailOnlyValidation), resendRegistrationCode);
router.post('/register', authLimiter, validate(registerValidation), registerUser);

// Login-redirect verification routes (for existing unverified accounts)
router.post('/verify-email', verifyIpLimiter, verifyEmailLimiter, validate(verifyEmailValidation), verifyEmail);
router.post('/resend-code', validate(emailOnlyValidation), resendCode);

// Forgot-password routes
router.post('/forgot-password', validate(emailOnlyValidation), forgotPassword);
router.post('/verify-reset-code', resetCodeIpLimiter, resetCodeEmailLimiter, validate(verifyEmailValidation), verifyResetCode);
router.post('/reset-password', resetPasswordLimiter, validate(resetPasswordValidation), resetPassword);

router.post('/login', authLimiter, validate(loginValidation), loginUser);
router.post('/logout', logoutUser);
router.get('/me', protect, getMe);

export default router;