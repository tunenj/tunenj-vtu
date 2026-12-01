import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';

// Database configuration
import connectDB from './config/db.js';

// API routes
import authRoutes from './routes/auth.js';
import walletRoutes from './routes/wallet.js';
import vtuRoutes from './routes/vtu.js';
import dashboardRoutes from './routes/dashboard.js';
import transactionRoutes from './routes/transactions.js';
import notificationRoutes from './routes/notifications.js';
import billsRoutes from './routes/bills.js';

// Monnify webhook routes
import webhookRoutes from './routes/webhooks.js';

const app = express();

const PORT = process.env.PORT || 5000;

const isProduction =
  process.env.NODE_ENV === 'production';

// Disable Express identification header
app.disable('x-powered-by');

// ─── Security Middleware ──────────────────

app.use(helmet());

// ─── CORS Configuration ───────────────────

if (isProduction && !process.env.FRONTEND_URL) {
  throw new Error(
    'FRONTEND_URL is required in production'
  );
}

const allowedOrigins = (
  process.env.FRONTEND_URL || 'http://localhost:3000'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow Postman and server-to-server requests,
      // including Monnify webhook notifications
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      const error = new Error(
        'Origin not allowed by CORS'
      );

      error.status = 403;

      return callback(error);
    },

    // Allow authentication cookies
    credentials: true,

    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ],

    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-CSRF-Token',
    ],

    optionsSuccessStatus: 204,

    maxAge: 600,
  })
);

// ─── Request Body Parsers ──────────────────

app.use(
  express.json({
    limit: '1mb',

    verify: (req, res, buffer) => {
      // Preserve the original Monnify request body
      // for webhook signature verification

      const requestPath = req.originalUrl
        .split('?')[0]
        .toLowerCase()
        .replace(/\/+$/, '');

      if (
        requestPath === '/api/webhooks/monnify'
      ) {
        req.rawBody = Buffer.from(buffer);
      }
    },
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: '1mb',
  })
);

// ─── Cookie Parser ─────────────────────────

// Makes authentication cookies available
// through req.cookies

app.use(cookieParser());

// ─── Request Logging ───────────────────────

if (!isProduction) {
  app.use(morgan('dev'));
}

// ─── Webhook Rate Limiting ─────────────────

// Separate rate limiter for payment notifications.
// Webhooks should not share the customer's API limit.

const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,

  max: 300,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,
    message: 'Too many webhook requests.',
  },
});

// ─── Webhook Routes ────────────────────────

// Register before the general API rate limiter.
// Authentication is handled by webhookController.js,
// not the customer's JWT authentication middleware.

app.use(
  '/api/webhooks',
  webhookLimiter,
  webhookRoutes
);

// ─── General API Rate Limiting ──────────────

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  max: 100,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,
    message:
      'Too many requests. Please try again later.',
  },
});

app.use('/api', apiLimiter);

// ─── Root Route ────────────────────────────

app.get('/', (req, res) => {
  return res.status(200).json({
    success: true,

    message: 'VTU Backend API is running',

    version: '1.0.0',

    routes: {
      auth: '/api/auth',

      wallet: '/api/wallet',

      vtu: '/api/vtu',

      bills: '/api/bills',

      dashboard: '/api/dashboard',

      transactions: '/api/transactions',

      notifications: '/api/notifications',

      webhooks: '/api/webhooks',

      monnifyWebhook: '/api/webhooks/monnify',
    },
  });
});

// ─── API Routes ────────────────────────────

app.use('/api/auth', authRoutes);

app.use('/api/wallet', walletRoutes);

app.use('/api/vtu', vtuRoutes);

app.use('/api/bills', billsRoutes);

app.use('/api/dashboard', dashboardRoutes);

app.use('/api/transactions', transactionRoutes);

app.use('/api/notifications', notificationRoutes);

// ─── 404 Handler ───────────────────────────

app.use((req, res) => {
  return res.status(404).json({
    success: false,

    message: `Route ${req.path} not found`,
  });
});

// ─── Global Error Handler ──────────────────

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const errorStatus =
    err.statusCode || err.status || 500;

  const statusCode =
    Number.isInteger(errorStatus) &&
    errorStatus >= 400 &&
    errorStatus <= 599
      ? errorStatus
      : 500;

  console.error(
    `[${req.method}] ${req.path}:`,
    err.name
  );

  return res.status(statusCode).json({
    success: false,

    message:
      statusCode >= 500 && isProduction
        ? 'Something went wrong. Please try again.'
        : err.message || 'Internal server error',
  });
});

// ─── Start Server ──────────────────────────

const startServer = async () => {
  try {
    // Connect to MongoDB before accepting requests
    await connectDB();

    app.listen(PORT, () => {
      console.log('────────────────────────────');

      console.log(
        `Server running on port ${PORT}`
      );

      console.log(
        `Environment: ${
          process.env.NODE_ENV || 'development'
        }`
      );

      console.log(
        `Allowed origins: ${allowedOrigins.join(', ')}`
      );

      console.log(
        `Monnify environment: ${
          process.env.MONNIFY_BASE_URL ===
          'https://sandbox.monnify.com'
            ? 'SANDBOX'
            : process.env.MONNIFY_BASE_URL ===
                'https://api.monnify.com'
              ? 'LIVE'
              : 'NOT CONFIGURED'
        }`
      );

      console.log(
        `Webhook endpoint: http://localhost:${PORT}/api/webhooks/monnify`
      );

      console.log('────────────────────────────');
    });
  } catch (error) {
    console.error(
      'Unable to start server:',
      error.name
    );

    process.exit(1);
  }
};

startServer();