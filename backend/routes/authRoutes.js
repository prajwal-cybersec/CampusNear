import express from 'express';
import rateLimit from 'express-rate-limit';
import { body } from 'express-validator';
import {
  registerUser,
  loginUser,
  logoutUser,
  getMe,
} from '../controllers/authController.js';
import { resetPassword } from '../controllers/passwordResetController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

// Strict rate limit: max 10 register/login/reset attempts per 15 minutes per IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in 15 minutes.' },
});

// Validation rules for user registration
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

// Validation rules for forgot-password reset
const resetPasswordValidation = [
  body('email')
    .isString()
    .withMessage('Enter a valid email address.')
    .trim()
    .toLowerCase()
    .isLength({ min: 3, max: 254 })
    .withMessage('Enter a valid email address.')
    .isEmail()
    .withMessage('Enter a valid email address.'),
  body('password')
    .isString()
    .withMessage('Password must be at least 8 characters.')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be between 8 and 128 characters.'),
];

router.post('/register', authLimiter, validate(registerValidation), registerUser);
router.post('/login', authLimiter, validate(loginValidation), loginUser);
router.post('/reset-password', authLimiter, validate(resetPasswordValidation), resetPassword);
router.post('/logout', logoutUser);
router.get('/me', protect, getMe);

export default router;
