// middleware/auth.js

import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// ============================================================
// EXTRACT ACCESS TOKEN
// ============================================================

const getAccessToken = (req) => {
  // Retrieve token from HttpOnly cookie
  if (req.cookies?.accessToken) {
    return req.cookies.accessToken;
  }

  // Support Bearer tokens for Postman and API clients
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
};

// ============================================================
// PROTECT ROUTES
// ============================================================

const protect = async (req, res, next) => {
  try {
    const token = getAccessToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, no token',
        code: 'TOKEN_MISSING',
      });
    }

    // Verify access token
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ['HS256'],
      }
    );

    if (!decoded?.id) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token',
        code: 'TOKEN_INVALID',
      });
    }

    // Retrieve authenticated user
    const user = await User.findById(
      decoded.id
    ).select(
      '-password -pin -otp -passwordResetToken -passwordResetExpires -ninHash -pendingNin'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User no longer exists',
        code: 'USER_NOT_FOUND',
      });
    }

    // Ensure account is verified
    if (
      !user.isEmailVerified &&
      !user.isPhoneVerified
    ) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your account',
        code: 'ACCOUNT_NOT_VERIFIED',
      });
    }

    // Attach authenticated user to request
    req.user = user;

    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Access token has expired',
        code: 'TOKEN_EXPIRED',
      });
    }

    if (
      error.name === 'JsonWebTokenError' ||
      error.name === 'NotBeforeError' ||
      error.name === 'CastError'
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token',
        code: 'TOKEN_INVALID',
      });
    }

    console.error(
      'Authentication middleware error:',
      error.name
    );

    return res.status(500).json({
      success: false,
      message: 'Unable to authenticate user',
    });
  }
};

// ============================================================
// ROLE-BASED AUTHORIZATION
// ============================================================

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message:
          'You do not have permission to access this resource',
        code: 'ACCESS_DENIED',
      });
    }

    return next();
  };
};

// ============================================================
// OPTIONAL AUTHENTICATION
// ============================================================

export const optionalAuth = async (
  req,
  res,
  next
) => {
  req.user = null;

  try {
    const token = getAccessToken(req);

    if (!token) {
      return next();
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ['HS256'],
      }
    );

    if (!decoded?.id) {
      return next();
    }

    const user = await User.findById(
      decoded.id
    ).select(
      '-password -pin -otp -passwordResetToken -passwordResetExpires -ninHash -pendingNin'
    );

    if (
      user &&
      (
        user.isEmailVerified ||
        user.isPhoneVerified
      )
    ) {
      req.user = user;
    }

    return next();
  } catch (error) {
    req.user = null;

    return next();
  }
};

// ============================================================
// EXPORT PROTECT MIDDLEWARE
// ============================================================

export default protect;