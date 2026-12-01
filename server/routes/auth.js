
// routes/auth.js

import express from 'express';

import {
  register,
  verifyRegistration,
  login,
  refresh,
  logout,
  getMe,
  changePassword,
  sendPasswordResetOTP,
  verifyPasswordResetOTP,
  resetPassword,
  resendOTP,
} from '../controllers/authController.js';

import {
  validateRegister,
  validateVerifyRegistration,
  validateLogin,
  validateChangePassword,
  validateSendPasswordResetOTP,
  validateVerifyOTP,
  validateCompletePasswordReset,
  validateResendOTP,
} from '../middleware/validate.js';

import protect from '../middleware/auth.js';

const router = express.Router();

// ─── Prevent Authentication Response Caching ─────

router.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// ─── Origin Validation ───────────────────────────

const allowedOrigins = (
  process.env.FRONTEND_URL || 'http://localhost:3000'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const validateOrigin = (req, res, next) => {
  const origin = req.headers.origin;

  // Validate browser requests
  if (origin) {
    if (!allowedOrigins.includes(origin)) {
      return res.status(403).json({
        success: false,
        message: 'Request origin is not allowed',
      });
    }

    return next();
  }

  // Reject cross-site browser requests without Origin
  if (req.headers['sec-fetch-site'] === 'cross-site') {
    return res.status(403).json({
      success: false,
      message: 'Cross-site request is not allowed',
    });
  }

  // Allow Postman and server-to-server requests
  return next();
};

// ─── Registration ────────────────────────────────
// POST /api/auth/register

router.post(
  '/register',
  validateOrigin,
  validateRegister,
  register
);

// ─── Verify Registration ─────────────────────────
// POST /api/auth/register/verify

router.post(
  '/register/verify',
  validateOrigin,
  validateVerifyRegistration,
  verifyRegistration
);

// ─── Login ───────────────────────────────────────
// POST /api/auth/login

router.post(
  '/login',
  validateOrigin,
  validateLogin,
  login
);

// ─── Refresh Access Token ─────────────────────────
// POST /api/auth/refresh
// Refresh token is retrieved from HttpOnly cookies.
// No refresh token is required in the request body.

router.post(
  '/refresh',
  validateOrigin,
  refresh
);

// ─── Send Password Reset OTP ──────────────────────
// POST /api/auth/forgot-password

router.post(
  '/forgot-password',
  validateOrigin,
  validateSendPasswordResetOTP,
  sendPasswordResetOTP
);

// ─── Verify Password Reset OTP ────────────────────
// POST /api/auth/forgot-password/verify

router.post(
  '/forgot-password/verify',
  validateOrigin,
  validateVerifyOTP,
  verifyPasswordResetOTP
);

// ─── Reset Password ──────────────────────────────
// POST /api/auth/forgot-password/reset

router.post(
  '/forgot-password/reset',
  validateOrigin,
  validateCompletePasswordReset,
  resetPassword
);

// ─── Resend OTP ──────────────────────────────────
// POST /api/auth/resend-otp

router.post(
  '/resend-otp',
  validateOrigin,
  validateResendOTP,
  resendOTP
);

// ─── Health Check ────────────────────────────────
// GET /api/auth/health

router.get('/health', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Auth service is running',
    timestamp: new Date().toISOString(),
  });
});

// ─── Logout ──────────────────────────────────────
// POST /api/auth/logout
// Allow logout even if the access token has expired.

router.post(
  '/logout',
  validateOrigin,
  logout
);

// =================================================
// PROTECTED ROUTES
// =================================================

// ─── Get Authenticated User ───────────────────────
// GET /api/auth/me
// Used by the frontend AuthContext.

router.get(
  '/me',
  protect,
  getMe
);

// ─── Change Password ─────────────────────────────
// POST /api/auth/change-password

router.post(
  '/change-password',
  validateOrigin,
  protect,
  validateChangePassword,
  changePassword
);

// ─── Get User Profile ────────────────────────────
// GET /api/auth/profile
// Retained for backward compatibility.

router.get('/profile', protect, (req, res) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Profile retrieved successfully',

      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        phoneNumber: user.phone,
        role: user.role,

        isEmailVerified: Boolean(
          user.isEmailVerified
        ),

        isPhoneVerified: Boolean(
          user.isPhoneVerified
        ),

        isNinVerified: Boolean(
          user.isNinVerified
        ),

        isPinSet: Boolean(user.isPinSet),

        referralCode: user.referralCode,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Profile error:', error.name);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve profile',
    });
  }
});

export default router;
