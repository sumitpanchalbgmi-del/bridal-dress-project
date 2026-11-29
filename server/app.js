import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initDatabase, storageInfo } from './db.js';
import { extractUser } from './middleware/auth.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import authRoutes from './routes/auth.js';
import dressRoutes from './routes/dresses.js';
import bookingRoutes from './routes/bookings.js';
import deliveryRoutes from './routes/delivery.js';
import returnRoutes from './routes/returns.js';
import reviewRoutes from './routes/reviews.js';
import supportRoutes from './routes/support.js';
import couponRoutes from './routes/coupons.js';
import wishlistRoutes from './routes/wishlist.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : process.env.VERCEL
    ? path.join(os.tmpdir(), 'noor-zari-uploads')
    : path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(async (req, _res, next) => {
  try {
    if (req.path.startsWith('/api')) {
      await initDatabase();
    }
    next();
  } catch (err) {
    next(err);
  }
});

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return cb(null, true);
    }
    return cb(new Error('Not allowed by CORS policy'));
  },
  credentials: true,
}));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '6mb' }));
app.use(extractUser);
app.use('/uploads', express.static(uploadDir));

const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 35, message: 'Too many authentication attempts. Please wait 15 minutes.' });
const supportLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30, message: 'Too many requests. Please wait a few minutes.' });

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    brand: 'Noor & Zari Bridal Rental Atelier',
    storageMode: storageInfo.mode,
    persistentStorage: storageInfo.persistent,
    integrations: {
      razorpay: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      googleOAuth: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      googleMaps: Boolean(process.env.GOOGLE_MAPS_API_KEY),
    },
  });
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/support/tickets', supportLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/dresses', dressRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/returns', returnRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve built React frontend in full-stack Node deployments (Render, Railway, Docker, VPS, local prod)
const clientDistDir = path.resolve(__dirname, '../client/dist');
if (!process.env.VERCEL && fs.existsSync(path.join(clientDistDir, 'index.html'))) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      return next();
    }
    return res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  const status = err.status || (err.message?.includes('CORS') ? 403 : 500);
  const msg = process.env.NODE_ENV === 'production' && status === 500
    ? 'Internal server error'
    : (err.message || 'Internal server error');
  res.status(status).json({ error: msg });
});

export default app;
