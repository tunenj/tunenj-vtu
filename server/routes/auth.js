// routes/auth.js
import express from 'express';

import {
  register,
  verifyRegistration,
  login,
  refresh,
  logout,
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
  validateRefresh,
  validateChangePassword,
  validateSendPasswordResetOTP,
  validateVerifyOTP,
  validateCompletePasswordReset,
  validateResendOTP,
} from '../middleware/validate.js';

import protect from '../middleware/auth.js';

const router = express.Router();

// Registration
// POST /api/auth/register
// Body: firstName, lastName, email, phoneNumber, password
router.post(
  '/register',
  validateRegister,
  register
);

// Verify registration
router.post(
  '/register/verify',
  validateVerifyRegistration,
  verifyRegistration
);

// Login
router.post(
  '/login',
  validateLogin,
  login
);

// Refresh token
router.post(
  '/refresh',
  validateRefresh,
  refresh
);

// Send password reset OTP
router.post(
  '/forgot-password',
  validateSendPasswordResetOTP,
  sendPasswordResetOTP
);

// Verify password reset OTP
router.post(
  '/forgot-password/verify',
  validateVerifyOTP,
  verifyPasswordResetOTP
);

// Reset password
router.post(
  '/forgot-password/reset',
  validateCompletePasswordReset,
  resetPassword
);

// Resend OTP
router.post(
  '/resend-otp',
  validateResendOTP,
  resendOTP
);

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Auth service is running',
    timestamp: new Date().toISOString(),
  });
});

// Protected routes
router.post(
  '/logout',
  protect,
  logout
);

router.post(
  '/change-password',
  protect,
  validateChangePassword,
  changePassword
);

// Get user profile
router.get('/profile', protect, (req, res) => {
  try {
    res.json({
      success: true,
      message: 'Profile retrieved successfully',

      user: {
        id: req.user.id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        phone: req.user.phone,
        phoneNumber: req.user.phone,
        role: req.user.role,
        isEmailVerified: req.user.isEmailVerified,
        isPhoneVerified: req.user.isPhoneVerified,
        isNinVerified: req.user.isNinVerified,
        referralCode: req.user.referralCode,
        createdAt: req.user.createdAt,
      },
    });
  } catch (err) {
    console.error('Profile error:', err);

    res.status(500).json({
      success: false,
      message: 'Unable to retrieve profile',
    });
  }
});

export default router;