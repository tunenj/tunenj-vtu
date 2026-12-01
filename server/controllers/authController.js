// controllers/authController.js

import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import Wallet from '../models/Wallet.js';

import { emailService } from '../services/emailService/index.js';
import OTPService from '../services/otpService.js';

import {
  setAuthCookies,
  setAccessCookie,
  clearAuthCookies,
} from '../utils/cookies.js';

// ============================================================
// CONSTANTS
// ============================================================

const REG_OTP_LENGTH = 4;
const RESET_OTP_LENGTH = 4;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 3;
const RESEND_COOLDOWN_MS = 60 * 1000;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

const PHONE_REGEX = /^0[789][01]\d{8}$/;
const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const PASSWORD_REGEX =
  /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const PASSWORD_RULE_MESSAGE =
  'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol';

// ============================================================
// HELPER FUNCTIONS
// ============================================================

// Generate JWT tokens

const generateTokens = (userId) => {
  const accessToken = jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: '10m' }
  );

  const refreshToken = jwt.sign(
    { id: userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );

  return { accessToken, refreshToken };
};

// Normalize Nigerian phone numbers

const normalizePhone = (value = '') => {
  let phone = String(value).replace(/[\s-]/g, '');

  if (phone.startsWith('+234')) {
    phone = '0' + phone.slice(4);
  } else if (
    phone.startsWith('234') &&
    phone.length === 13
  ) {
    phone = '0' + phone.slice(3);
  }

  return phone;
};

// Normalize email address

const normalizeEmail = (value = '') =>
  String(value).trim().toLowerCase();

// Allow login with email or phone number

const identifierQuery = (identifier) =>
  identifier.includes('@')
    ? { email: normalizeEmail(identifier) }
    : { phone: normalizePhone(identifier) };

// Check account verification

const isAccountVerified = (user) =>
  Boolean(
    user.isEmailVerified ||
    user.isPhoneVerified
  );

// Validate password

const isValidPassword = (password) =>
  typeof password === 'string' &&
  PASSWORD_REGEX.test(password) &&
  Buffer.byteLength(password, 'utf8') <= 72;

// Generate registration OTP

const generateRegistrationOTP = () =>
  crypto
    .randomInt(0, 10 ** REG_OTP_LENGTH)
    .toString()
    .padStart(REG_OTP_LENGTH, '0');

// Generate password reset OTP

const generateResetOTP = () =>
  crypto
    .randomInt(0, 10 ** RESET_OTP_LENGTH)
    .toString()
    .padStart(RESET_OTP_LENGTH, '0');

// Build hashed OTP object

const buildOtp = async (otp, purpose) => ({
  code: await OTPService.hashOTP(otp),
  purpose,
  expiresAt: new Date(Date.now() + OTP_TTL_MS),
  sentAt: new Date(),
  attempts: 0,
  verified: false,
});

// Check OTP resend cooldown

const isCoolingDown = (user) => {
  const sentAt = user.otp?.sentAt;

  return sentAt
    ? Date.now() - new Date(sentAt).getTime() <
        RESEND_COOLDOWN_MS
    : false;
};

// Calculate remaining cooldown time

const cooldownSecondsLeft = (user) =>
  Math.max(
    1,
    Math.ceil(
      (
        RESEND_COOLDOWN_MS -
        (
          Date.now() -
          new Date(user.otp.sentAt).getTime()
        )
      ) / 1000
    )
  );

// Send registration verification code

const sendRegistrationCode = async ({
  email,
  otp,
}) => {
  try {
    await emailService.sendRegistrationOTP(
      email,
      otp
    );

    return true;
  } catch (error) {
    console.error(
      'Failed to send registration OTP:',
      error.message
    );

    return false;
  }
};

// ============================================================
// PUBLIC USER RESPONSE
// ============================================================

const publicUser = (user) => ({
  id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone,
  phoneNumber: user.phone,
  referralCode: user.referralCode,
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
});

// ============================================================
// PUBLIC WALLET RESPONSE
// ============================================================

const publicWallet = (wallet) => {
  if (!wallet) return null;

  return {
    balance: wallet.balance ?? 0,
    currency: wallet.currency || 'NGN',

    virtualAccount:
      wallet.virtualAccount?.accountNumber
        ? {
            accountNumber:
              wallet.virtualAccount.accountNumber,

            bankName:
              wallet.virtualAccount.bankName,

            accountName:
              wallet.virtualAccount.accountName,

            provider:
              wallet.virtualAccount.provider,
          }
        : null,
  };
};

// ============================================================
// CREATE INTERNAL WALLET
// ============================================================

const ensureWallet = async (user) => {
  return Wallet.findOneAndUpdate(
    {
      user: user._id,
    },
    {
      $setOnInsert: {
        user: user._id,
        balance: 0,
        currency: 'NGN',
      },
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    }
  );
};

// ============================================================
// REGISTRATION
// POST /api/auth/register
// ============================================================

export const register = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      password,
      confirmPassword,
      referralCode,
      acceptedTerms,
    } = req.body;

    const phone = normalizePhone(
      req.body.phoneNumber ?? req.body.phone
    );

    const email = normalizeEmail(req.body.email);

    const first =
      typeof firstName === 'string'
        ? firstName.trim()
        : '';

    const last =
      typeof lastName === 'string'
        ? lastName.trim()
        : '';

    // Validate registration fields

    const errors = {};

    if (first.length < 2 || first.length > 50) {
      errors.firstName =
        'Enter a valid first name';
    }

    if (last.length < 2 || last.length > 50) {
      errors.lastName =
        'Enter a valid last name';
    }

    if (!PHONE_REGEX.test(phone)) {
      errors.phoneNumber =
        'Enter a valid Nigerian phone number';
    }

    if (!EMAIL_REGEX.test(email)) {
      errors.email =
        'Enter a valid email address';
    }

    if (!isValidPassword(password)) {
      errors.password =
        PASSWORD_RULE_MESSAGE +
        '. Password must not exceed 72 bytes.';
    }

    if (
      confirmPassword !== undefined &&
      confirmPassword !== password
    ) {
      errors.confirmPassword =
        'Passwords do not match';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message:
          'Please check the highlighted fields',
        errors,
      });
    }

    // Validate optional referral code

    let referrer = null;

    const code = String(referralCode || '')
      .trim()
      .toUpperCase();

    if (code) {
      referrer = await User.findOne({
        referralCode: code,
      }).select('_id');

      if (!referrer) {
        return res.status(400).json({
          success: false,
          message: 'Referral code not found',

          errors: {
            referralCode:
              'Invalid referral code',
          },
        });
      }
    }

    // Check duplicate email and phone

    const emailUser = await User.findOne({
      email,
    });

    const phoneUser = await User.findOne({
      phone,
    });

    const conflict = {};

    if (
      emailUser &&
      isAccountVerified(emailUser)
    ) {
      conflict.email =
        'Email already registered';
    }

    if (
      phoneUser &&
      (
        !emailUser ||
        String(phoneUser._id) !==
          String(emailUser._id)
      )
    ) {
      conflict.phoneNumber =
        'Phone number already registered';
    }

    if (Object.keys(conflict).length > 0) {
      return res.status(409).json({
        success: false,
        message: Object.values(conflict).join('. '),
        errors: conflict,
      });
    }

    // Reuse pending registration

    let user = emailUser;

    if (
      user &&
      user.otp?.purpose === 'registration' &&
      isCoolingDown(user)
    ) {
      const retryAfter =
        cooldownSecondsLeft(user);

      return res.status(429).json({
        success: false,
        message:
          `Please wait ${retryAfter} seconds before requesting another code`,
        retryAfter,
      });
    }

    // Generate registration OTP

    const otp = generateRegistrationOTP();

    const otpData = await buildOtp(
      otp,
      'registration'
    );

    // Update existing pending registration

    if (user) {
      user.firstName = first;
      user.lastName = last;
      user.email = email;
      user.phone = phone;
      user.password = password;

      user.referredBy = referrer
        ? referrer._id
        : undefined;

      if (acceptedTerms === true) {
        user.termsAcceptedAt = new Date();
      }

      user.pendingRegistration = undefined;

      // Clear previous pending KYC information

      user.pendingNin = undefined;
      user.ninHash = undefined;
      user.isNinVerified = false;
      user.ninVerifiedAt = null;
      user.identity = undefined;

      user.isEmailVerified = false;
      user.isPhoneVerified = false;

      user.emailVerifiedAt = undefined;
      user.phoneVerifiedAt = undefined;
      user.verifiedAt = undefined;

      user.otp = otpData;
    } else {
      // Create new user without NIN or BVN

      user = new User({
        firstName: first,
        lastName: last,
        email,
        phone,
        password,

        role: 'user',

        isEmailVerified: false,
        isPhoneVerified: false,
        isNinVerified: false,

        referredBy: referrer
          ? referrer._id
          : undefined,

        termsAcceptedAt:
          acceptedTerms === true
            ? new Date()
            : undefined,

        otp: otpData,
      });
    }

    // Password is hashed by User model middleware

    await user.save();

    // Send email verification OTP

    const sent = await sendRegistrationCode({
      email,
      otp,
    });

    if (!sent) {
      return res.status(503).json({
        success: false,
        message:
          'We could not send your verification code. Please try again.',
      });
    }

    return res.status(200).json({
      success: true,

      message:
        `We sent a ${REG_OTP_LENGTH}-digit code to your email. Valid for 10 minutes.`,

      email,
      phone,
      phoneNumber: phone,

      expiresIn: OTP_TTL_MS / 1000,
      resendIn: RESEND_COOLDOWN_MS / 1000,
      codeLength: REG_OTP_LENGTH,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          'Email, phone number or referral code is already in use',
      });
    }

    console.error(
      'Registration error:',
      error
    );

    return res.status(500).json({
      success: false,
      message:
        'Something went wrong. Please try again.',
    });
  }
};

// ============================================================
// VERIFY REGISTRATION
// POST /api/auth/register/verify
// ============================================================

export const verifyRegistration = async (
  req,
  res
) => {
  try {
    const email = normalizeEmail(req.body.email);

    const code = String(
      req.body.otp ?? req.body.code ?? ''
    ).trim();

    if (
      !EMAIL_REGEX.test(email) ||
      !new RegExp(
        `^\\d{${REG_OTP_LENGTH}}$`
      ).test(code)
    ) {
      return res.status(400).json({
        success: false,
        message:
          `Enter the ${REG_OTP_LENGTH}-digit code sent to your email`,
      });
    }

    const user = await User.findOne({
      email,

      isEmailVerified: {
        $ne: true,
      },

      isPhoneVerified: {
        $ne: true,
      },

      'otp.purpose': 'registration',
      'otp.verified': false,
    });

    if (!user || !user.otp?.code) {
      return res.status(400).json({
        success: false,
        message:
          'No pending registration found. Please register again.',
      });
    }

    // Check OTP expiration

    if (
      !user.otp.expiresAt ||
      Date.now() >= user.otp.expiresAt.getTime()
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Code expired. Please request a new code.',
      });
    }

    // Check maximum OTP attempts

    if (user.otp.attempts >= OTP_MAX_ATTEMPTS) {
      return res.status(400).json({
        success: false,
        message:
          'Too many wrong attempts. Please request a new code.',
      });
    }

    const otpFilter = {
      _id: user._id,

      isEmailVerified: {
        $ne: true,
      },

      isPhoneVerified: {
        $ne: true,
      },

      'otp.code': user.otp.code,
      'otp.purpose': 'registration',
      'otp.verified': false,

      'otp.expiresAt': {
        $gt: new Date(),
      },

      'otp.attempts': {
        $lt: OTP_MAX_ATTEMPTS,
      },
    };

    // Verify hashed OTP

    const isValid = await OTPService.verifyOTP(
      code,
      user.otp.code
    );

    if (!isValid) {
      const updated = await User.findOneAndUpdate(
        otpFilter,
        {
          $inc: {
            'otp.attempts': 1,
          },
        },
        {
          new: true,
        }
      );

      if (!updated) {
        return res.status(400).json({
          success: false,
          message:
            'OTP expired or no longer valid',
        });
      }

      return res.status(400).json({
        success: false,

        message:
          updated.otp.attempts >= OTP_MAX_ATTEMPTS
            ? 'Too many wrong attempts. Request a new code.'
            : 'Invalid verification code',

        attemptsLeft: Math.max(
          0,
          OTP_MAX_ATTEMPTS -
            updated.otp.attempts
        ),
      });
    }

    // Create internal wallet without Monnify

    const wallet = await ensureWallet(user);

    // Verify email and consume OTP atomically

    const verifiedUser =
      await User.findOneAndUpdate(
        otpFilter,
        {
          $set: {
            isEmailVerified: true,
            emailVerifiedAt: new Date(),
            verifiedAt: new Date(),
          },

          $unset: {
            otp: 1,
            pendingRegistration: 1,
            pendingNin: 1,
          },
        },
        {
          new: true,
        }
      );

    if (!verifiedUser) {
      return res.status(400).json({
        success: false,
        message:
          'Verification code expired or has already been used.',
      });
    }

    // Send welcome email

    Promise.resolve()
      .then(() =>
        emailService.sendWelcomeEmail(
          verifiedUser.email,
          verifiedUser.firstName
        )
      )
      .catch((error) =>
        console.error(
          'Welcome email failed:',
          error.message
        )
      );

    // Generate authentication tokens

    const {
      accessToken,
      refreshToken,
    } = generateTokens(verifiedUser._id);

    // Store tokens in HttpOnly cookies

    setAuthCookies(
      res,
      accessToken,
      refreshToken
    );

    res.setHeader(
      'Cache-Control',
      'no-store'
    );

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      user: publicUser(verifiedUser),
      wallet: publicWallet(wallet),
    });
  } catch (error) {
    console.error(
      'Verify registration error:',
      error
    );

    return res.status(500).json({
      success: false,
      message:
        'Something went wrong. Please try again.',
    });
  }
};

// ============================================================
// LOGIN
// POST /api/auth/login
// ============================================================

export const login = async (req, res) => {
  try {
    const identifier = String(
      req.body.identifier ??
      req.body.email ??
      req.body.phoneNumber ??
      req.body.phone ??
      ''
    ).trim();

    const { password } = req.body;

    if (
      !identifier ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Please provide your email or phone number and password',
      });
    }

    // Explicitly select password

    const user = await User.findOne(
      identifierQuery(identifier)
    ).select('+password');

    if (
      !user ||
      !(await user.matchPassword(password))
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Check account verification

    if (!isAccountVerified(user)) {
      return res.status(403).json({
        success: false,
        message:
          'Please verify your account to continue',

        needsVerification: true,
        email: user.email,
      });
    }

    // Update login information

    user.lastLoginAt = new Date();

    user.lastLoginIP =
      req.ip || req.socket?.remoteAddress;

    user.lastLoginUserAgent =
      req.headers['user-agent'];

    await user.save();

    // Ensure user has a wallet

    const wallet = await ensureWallet(user);

    // Generate authentication tokens

    const {
      accessToken,
      refreshToken,
    } = generateTokens(user._id);

    // Store tokens in HttpOnly cookies

    setAuthCookies(
      res,
      accessToken,
      refreshToken
    );

    res.setHeader(
      'Cache-Control',
      'no-store'
    );

    // Do not return JWT tokens in JSON

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      user: publicUser(user),
      wallet: publicWallet(wallet),
    });
  } catch (error) {
    console.error(
      'Login error:',
      error
    );

    return res.status(500).json({
      success: false,
      message:
        'Something went wrong. Please try again.',
    });
  }
};

// ============================================================
// GET AUTHENTICATED USER
// GET /api/auth/me
// ============================================================

export const getMe = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
    }

    res.setHeader(
      'Cache-Control',
      'no-store'
    );

    return res.status(200).json({
      success: true,
      message: 'User retrieved successfully',
      data: publicUser(req.user),
    });
  } catch (error) {
    console.error(
      'Get authenticated user error:',
      error.name
    );

    return res.status(500).json({
      success: false,
      message:
        'Unable to retrieve user information',
    });
  }
};

// ============================================================
// REFRESH ACCESS TOKEN
// POST /api/auth/refresh
// ============================================================

export const refresh = async (req, res) => {
  try {
    // Retrieve refresh token from HttpOnly cookie

    const refreshToken =
      req.cookies?.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'No refresh token provided',
      });
    }

    // Verify refresh token

    const decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET
    );

    if (!decoded.id) {
      clearAuthCookies(res);

      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    const user = await User.findById(
      decoded.id
    ).select('-password -pin');

    if (
      !user ||
      !isAccountVerified(user)
    ) {
      clearAuthCookies(res);

      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    // Generate new access token

    const accessToken = jwt.sign(
      {
        id: user._id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '10m',
      }
    );

    // Update access token cookie only

    setAccessCookie(
      res,
      accessToken
    );

    res.setHeader(
      'Cache-Control',
      'no-store'
    );

    return res.status(200).json({
      success: true,
      message:
        'Access token refreshed successfully',
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      clearAuthCookies(res);

      return res.status(401).json({
        success: false,
        message:
          'Refresh token expired. Please login again.',
      });
    }

    if (
      error.name === 'JsonWebTokenError' ||
      error.name === 'NotBeforeError'
    ) {
      clearAuthCookies(res);

      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    console.error(
      'Refresh token error:',
      error.name
    );

    return res.status(500).json({
      success: false,
      message:
        'Unable to refresh your session',
    });
  }
};

// ============================================================
// LOGOUT
// POST /api/auth/logout
// ============================================================

export const logout = async (req, res) => {
  try {
    // Clear access and refresh token cookies

    clearAuthCookies(res);

    res.setHeader(
      'Cache-Control',
      'no-store'
    );

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error(
      'Logout error:',
      error
    );

    return res.status(500).json({
      success: false,
      message: 'Logout failed',
    });
  }
};

// ============================================================
// CHANGE PASSWORD
// POST /api/auth/change-password
// ============================================================

export const changePassword = async (
  req,
  res
) => {
  try {
    const {
      currentPassword,
      newPassword,
      confirmNewPassword,
    } = req.body;

    const userId = req.user.id;

    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Please provide current and new password',
      });
    }

    if (
      confirmNewPassword !== undefined &&
      confirmNewPassword !== newPassword
    ) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match',
      });
    }

    if (!isValidPassword(newPassword)) {
      return res.status(400).json({
        success: false,

        message:
          PASSWORD_RULE_MESSAGE +
          '. Password must not exceed 72 bytes.',
      });
    }

    // Retrieve user with password

    const user = await User.findById(
      userId
    ).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Verify current password

    const isMatch = await user.matchPassword(
      currentPassword
    );

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message:
          'Current password is incorrect',
      });
    }

    // Update password

    user.password = newPassword;

    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.otp = undefined;

    await user.save();

    // Generate new authentication tokens

    const {
      accessToken,
      refreshToken,
    } = generateTokens(user._id);

    setAuthCookies(
      res,
      accessToken,
      refreshToken
    );

    res.setHeader(
      'Cache-Control',
      'no-store'
    );

    return res.status(200).json({
      success: true,
      message:
        'Password changed successfully',
    });
  } catch (error) {
    console.error(
      'Change password error:',
      error
    );

    return res.status(500).json({
      success: false,
      message:
        'Unable to change password',
    });
  }
};

// ============================================================
// SEND PASSWORD RESET OTP
// POST /api/auth/forgot-password
// ============================================================

export const sendPasswordResetOTP = async (
  req,
  res
) => {
  try {
    const email = normalizeEmail(req.body.email);

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message:
          'Please provide a valid email address',
      });
    }

    // Generic response prevents direct account enumeration

    const response = {
      success: true,

      message:
        'If your email is registered, you will receive a password reset OTP',

      expiresIn: OTP_TTL_MS / 1000,
      resendIn: RESEND_COOLDOWN_MS / 1000,
      codeLength: RESET_OTP_LENGTH,
    };

    const user = await User.findOne({
      email,
      isEmailVerified: true,
    });

    if (!user) {
      return res.status(200).json(response);
    }

    if (isCoolingDown(user)) {
      return res.status(200).json(response);
    }

    // Generate password reset OTP

    const otp = generateResetOTP();

    user.otp = await buildOtp(
      otp,
      'password_reset'
    );

    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await user.save();

    // Send password reset email

    try {
      await emailService.sendPasswordResetOTP(
        user.email,
        otp
      );
    } catch (error) {
      console.error(
        'Failed to send password reset OTP:',
        error.message
      );
    }

    return res.status(200).json(response);
  } catch (error) {
    console.error(
      'Send password reset OTP error:',
      error
    );

    return res.status(500).json({
      success: false,
      message:
        'Unable to process password reset',
    });
  }
};

// ============================================================
// VERIFY PASSWORD RESET OTP
// POST /api/auth/forgot-password/verify
// ============================================================

export const verifyPasswordResetOTP = async (
  req,
  res
) => {
  try {
    const email = normalizeEmail(req.body.email);

    const otp = String(
      req.body.otp ?? ''
    ).trim();

    if (
      !EMAIL_REGEX.test(email) ||
      !new RegExp(
        `^\\d{${RESET_OTP_LENGTH}}$`
      ).test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Please provide a valid email and OTP',
      });
    }

    const user = await User.findOne({
      email,
      isEmailVerified: true,
      'otp.purpose': 'password_reset',
      'otp.verified': false,
    });

    if (!user || !user.otp?.code) {
      return res.status(400).json({
        success: false,
        message:
          'Invalid request or OTP expired',
      });
    }

    // Check OTP expiration

    if (
      !user.otp.expiresAt ||
      Date.now() >= user.otp.expiresAt.getTime()
    ) {
      return res.status(400).json({
        success: false,
        message:
          'OTP expired. Request a new OTP.',
      });
    }

    // Check maximum attempts

    if (user.otp.attempts >= OTP_MAX_ATTEMPTS) {
      return res.status(400).json({
        success: false,
        message:
          'Too many failed attempts. Request a new OTP.',
      });
    }

    const otpFilter = {
      _id: user._id,
      isEmailVerified: true,
      'otp.code': user.otp.code,
      'otp.purpose': 'password_reset',
      'otp.verified': false,

      'otp.expiresAt': {
        $gt: new Date(),
      },

      'otp.attempts': {
        $lt: OTP_MAX_ATTEMPTS,
      },
    };

    // Verify OTP

    const isValid = await OTPService.verifyOTP(
      otp,
      user.otp.code
    );

    if (!isValid) {
      const updated =
        await User.findOneAndUpdate(
          otpFilter,
          {
            $inc: {
              'otp.attempts': 1,
            },
          },
          {
            new: true,
          }
        );

      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP',

        attemptsLeft: updated
          ? Math.max(
              0,
              OTP_MAX_ATTEMPTS -
                updated.otp.attempts
            )
          : 0,
      });
    }

    // Generate password reset token

    const resetToken =
      OTPService.generateToken();

    const hashedToken =
      OTPService.hashToken(resetToken);

    // Save hashed reset token and consume OTP

    const updated =
      await User.findOneAndUpdate(
        otpFilter,
        {
          $set: {
            passwordResetToken: hashedToken,

            passwordResetExpires: new Date(
              Date.now() + RESET_TOKEN_TTL_MS
            ),
          },

          $unset: {
            otp: 1,
          },
        },
        {
          new: true,
        }
      );

    if (!updated) {
      return res.status(400).json({
        success: false,
        message:
          'OTP expired or has already been used',
      });
    }

    res.setHeader(
      'Cache-Control',
      'no-store'
    );

    return res.status(200).json({
      success: true,
      message: 'OTP verified successfully',
      resetToken,
      expiresIn: RESET_TOKEN_TTL_MS / 1000,
    });
  } catch (error) {
    console.error(
      'Verify password reset OTP error:',
      error
    );

    return res.status(500).json({
      success: false,
      message: 'Unable to verify OTP',
    });
  }
};

// ============================================================
// RESET PASSWORD
// POST /api/auth/forgot-password/reset
// ============================================================

export const resetPassword = async (
  req,
  res
) => {
  try {
    const {
      resetToken,
      newPassword,
      confirmNewPassword,
    } = req.body;

    const email = normalizeEmail(req.body.email);

    if (
      !EMAIL_REGEX.test(email) ||
      typeof resetToken !== 'string' ||
      !resetToken ||
      typeof newPassword !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Please provide email, reset token and new password',
      });
    }

    if (
      confirmNewPassword !== undefined &&
      confirmNewPassword !== newPassword
    ) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match',
      });
    }

    if (!isValidPassword(newPassword)) {
      return res.status(400).json({
        success: false,

        message:
          PASSWORD_RULE_MESSAGE +
          '. Password must not exceed 72 bytes.',
      });
    }

    // Hash reset token

    const hashedToken =
      OTPService.hashToken(resetToken);

    // Hash password manually because findOneAndUpdate
    // does not trigger User pre-save middleware

    const bcrypt =
      (await import('bcryptjs')).default;

    const hashedPassword = await bcrypt.hash(
      newPassword,
      12
    );

    // Update password and consume reset token atomically

    const user = await User.findOneAndUpdate(
      {
        email,
        isEmailVerified: true,
        passwordResetToken: hashedToken,

        passwordResetExpires: {
          $gt: new Date(),
        },
      },
      {
        $set: {
          password: hashedPassword,
        },

        $unset: {
          passwordResetToken: 1,
          passwordResetExpires: 1,
          otp: 1,
        },
      },
      {
        new: true,
      }
    );

    if (!user) {
      return res.status(400).json({
        success: false,
        message:
          'Invalid or expired reset token',
      });
    }

    // Ensure user has a wallet

    const wallet = await ensureWallet(user);

    // Generate authentication tokens

    const {
      accessToken,
      refreshToken,
    } = generateTokens(user._id);

    // Store tokens in HttpOnly cookies

    setAuthCookies(
      res,
      accessToken,
      refreshToken
    );

    res.setHeader(
      'Cache-Control',
      'no-store'
    );

    return res.status(200).json({
      success: true,
      message: 'Password reset successful',
      user: publicUser(user),
      wallet: publicWallet(wallet),
    });
  } catch (error) {
    console.error(
      'Reset password error:',
      error
    );

    return res.status(500).json({
      success: false,
      message: 'Unable to reset password',
    });
  }
};

// ============================================================
// RESEND OTP
// POST /api/auth/resend-otp
// ============================================================

export const resendOTP = async (req, res) => {
  try {
    const purpose =
      req.body.purpose || 'registration';

    if (
      ![
        'registration',
        'password_reset',
      ].includes(purpose)
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Invalid purpose. Use registration or password_reset',
      });
    }

    const email = normalizeEmail(req.body.email);

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message:
          'Please provide a valid email address',
      });
    }

    let user;

    if (purpose === 'registration') {
      user = await User.findOne({
        email,

        isEmailVerified: {
          $ne: true,
        },

        isPhoneVerified: {
          $ne: true,
        },
      });
    } else {
      // Reuse password reset logic

      return sendPasswordResetOTP(
        req,
        res
      );
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message:
          'User not found or already verified',
      });
    }

    // Check resend cooldown

    if (isCoolingDown(user)) {
      const retryAfter =
        cooldownSecondsLeft(user);

      return res.status(429).json({
        success: false,
        message:
          `Please wait ${retryAfter} seconds before requesting another code`,
        retryAfter,
      });
    }

    // Generate new registration OTP

    const otp = generateRegistrationOTP();

    user.otp = await buildOtp(
      otp,
      'registration'
    );

    await user.save();

    // Send new verification code

    const sent = await sendRegistrationCode({
      email: user.email,
      otp,
    });

    if (!sent) {
      return res.status(503).json({
        success: false,
        message:
          'We could not send a new code. Please try again.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'A new code has been sent',

      expiresIn: OTP_TTL_MS / 1000,
      resendIn: RESEND_COOLDOWN_MS / 1000,
      codeLength: REG_OTP_LENGTH,
    });
  } catch (error) {
    console.error(
      'Resend OTP error:',
      error
    );

    return res.status(500).json({
      success: false,
      message: 'Unable to resend OTP',
    });
  }
};