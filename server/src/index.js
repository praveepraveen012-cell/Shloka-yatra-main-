import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.routes.js';
import departureRoutes from './routes/departure.routes.js';
import routeRoutes from './routes/route.routes.js';
import pricingRoutes from './routes/pricing.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import enquiryRoutes from './routes/enquiry.routes.js';
import faqRoutes from './routes/faq.routes.js';
import adminRoutes from './routes/admin.routes.js';
import membershipRoutes from './routes/membership.routes.js';
import legalRoutes from './routes/legal.routes.js';
import galleryRoutes from './routes/gallery.routes.js';
import documentRoutes from './routes/document.routes.js';
import packageRoutes from './routes/package.routes.js';
import { bootstrapAdmin } from './bootstrap.js';
import { ensureLadakhRetreat } from './utils/ensureLadakhRetreat.js';
import { startAccountDeletionScheduler } from './services/accountDeletionWorker.js';
import { startBackupScheduler } from './services/backup.service.js';
import { errorHandler } from './middleware/errorHandler.js';
import { rateLimiter } from './middleware/rateLimiter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// Trust only configured proxy hops (default: 1 behind Nginx/ALB) so req.ip cannot be spoofed
const trustProxyRaw = process.env.TRUST_PROXY;
app.set('trust proxy', trustProxyRaw !== undefined ? (Number(trustProxyRaw) || trustProxyRaw) : 1);

// CORS Configuration
const allowedOrigins = [
  'https://praveepraveen012-cell.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean) : []),
];

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    if (
      process.env.NODE_ENV !== 'production' &&
      (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:'))
    ) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'X-Booking-Token', 'X-Admin-Division'],
};

app.use(cors(corsOptions));

// Preflight handler using the same strict origin policy
app.options('*', cors(corsOptions));

// Standard Security Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const connectSources =
    process.env.NODE_ENV === 'production'
      ? "'self' https://*.clerk.accounts.dev https://clerk.shlokayatra.com https:"
      : "'self' https: http:";
  res.setHeader(
    'Content-Security-Policy',
    `default-src 'self'; script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com https://*.clerk.accounts.dev; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https: blob:; connect-src ${connectSources}; frame-src 'self' https://accounts.google.com https://*.clerk.accounts.dev; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self';`
  );
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  next();
});

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Shloka Yatra Backend API',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// Feature flags query endpoint (for frontend dynamic capability discovery)
app.get('/api/features', (req, res) => {
  res.json({
    offlineTestPayment: process.env.ENABLE_OFFLINE_TEST_PAYMENT === 'true' || process.env.NODE_ENV !== 'production',
    paymentGatewayMode: process.env.PAYMENT_GATEWAY_MODE || 'sandbox',
    emailServiceEnabled: process.env.EMAIL_SERVICE_ENABLED === 'true',
  });
});

// Mount Routes with DB-backed IP rate limiting
const authIpMax = Number.parseInt(process.env.IP_AUTH_RATE_LIMIT_MAX || '120', 10) || 120;
const memberIpMax = Number.parseInt(process.env.IP_MEMBERSHIP_RATE_LIMIT_MAX || '180', 10) || 180;
app.use('/api/auth', rateLimiter({ windowMs: 15 * 60000, max: authIpMax, scope: 'IP_AUTH', message: 'Too many authentication attempts from this IP. Please try again later.' }), authRoutes);
app.use('/api/membership', rateLimiter({ windowMs: 15 * 60000, max: memberIpMax, scope: 'IP_MEMBERSHIP', message: 'Too many requests from this IP. Please try again later.' }), membershipRoutes);
app.use('/api/departures', departureRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/pricing', pricingRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', rateLimiter({ windowMs: 60000, max: 40 }), paymentRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/faqs', faqRoutes);
app.use('/api/legal', legalRoutes);
app.use('/api/gallery', galleryRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/admin', adminRoutes);

import fs from 'fs';

const clientDistPath = path.join(__dirname, '../../client/dist');

// Serve static client assets and handle SPA client-side routes
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
}

// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// SPA fallback for all valid client-side routes
app.get('*', (req, res) => {
  if (fs.existsSync(path.join(clientDistPath, 'index.html'))) {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  } else {
    res.status(404).send('Client build not found. Please run "npm run build" in client directory.');
  }
});

// Centralized error handler
app.use(errorHandler);

const isDirectRun = process.argv[1] && (process.argv[1].endsWith('index.js') || process.argv[1].endsWith('src\\index.js') || process.argv[1].endsWith('src/index.js'));
if (isDirectRun && process.env.NODE_ENV !== 'test' && !process.env.npm_lifecycle_event?.includes('test')) {
  bootstrapAdmin()
    .then(() => ensureLadakhRetreat())
    .then(() => {
      startAccountDeletionScheduler();
      startBackupScheduler();
    app.listen(PORT, () => {
      console.log(`Shloka Yatra Unified Web & API Server listening on port ${PORT}`);
      console.log(`Public Website: http://localhost:${PORT}`);
      console.log(`Health endpoint: http://localhost:${PORT}/api/health`);
    });
  });
}

export default app;
