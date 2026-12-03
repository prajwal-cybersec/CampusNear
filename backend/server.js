import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import connectDB from './config/db.js';
import mongoSanitize from './middleware/mongoSanitize.js';
import verifyOrigin from './middleware/csrfProtection.js';
import { getAllowedOrigins, isLocalDevOrigin } from './utils/allowedOrigins.js';
import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import ownerShopRoutes from './routes/ownerShopRoutes.js';
import adminShopRoutes from './routes/adminShopRoutes.js';
import adminUserRoutes from './routes/adminUserRoutes.js';
import shopRoutes from './routes/shopRoutes.js';

// Load settings from the .env file
dotenv.config();

const app = express();

// Trust reverse proxies (Render, Vercel, Nginx) so secure cookies and req.ip work properly
app.set('trust proxy', 1);

// HTTP security headers via helmet
app.use(helmet());

// CORS: allow trusted frontend with credentials (cookies)
const allowedOrigins = getAllowedOrigins();
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (process.env.NODE_ENV !== 'production' && isLocalDevOrigin(origin)) {
        return callback(null, true);
      }
      if (allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
        return callback(null, true);
      }
      return callback(new Error('Cross-origin request blocked by CORS'));
    },
    credentials: true,
  })
);

// JSON body limit: 10kb for most routes.
// Multipart/form-data (image uploads) is handled by multer directly in the route
// and is NOT subject to this express.json limit.
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Read cookies attached to incoming requests
app.use(cookieParser());

// Express 5 compatible NoSQL injection sanitizer (strips keys starting with $ or containing .)
app.use(mongoSanitize);

// CSRF / Origin header verification for state-changing requests (POST, PUT, PATCH, DELETE)
app.use(verifyOrigin);

// General rate limiter for all /api endpoints: max 200 requests per 15 minutes per IP
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again after 15 minutes.' },
});
app.use('/api', apiLimiter);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'CampusNear backend is running' });
});

// Application routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/owner/shops', ownerShopRoutes);
app.use('/api/admin/shops', adminShopRoutes);
app.use('/api/admin/users', adminUserRoutes);
app.use('/api/shops', shopRoutes);

// Catch-all for undefined routes
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Central error handler
app.use((err, req, res, next) => {
  // Handle malformed JSON body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'Invalid JSON payload.' });
  }

  // Handle request entity too large
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request payload too large (max 10kb).' });
  }

  const statusCode = err.statusCode || err.status || 500;

  if (process.env.NODE_ENV !== 'production') {
    console.error(err);
  } else {
    console.error(err.message || 'Internal Server Error');
  }

  res.status(statusCode).json({
    message: statusCode === 500 ? 'Something went wrong on the server' : err.message,
  });
});

const PORT = process.env.PORT || 5000;

// Connect to the database first, then start listening
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});
