// models/User.js
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const UserSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 20,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 20,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
      match: [
        /^0[789][01]\d{8}$/,
        'Enter a valid Nigerian phone number',
      ],
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
    },

    pin: {
      type: String,
      required: [true, 'PIN is required'],
      match: [
        /^\d{4}$/,
        'Enter a valid 4-digit PIN',
      ],
    },

    role: {
      type: String,
      enum: ['user', 'admin', 'reseller'],
      default: 'user',
    },

    referralCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },

    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    // Optional KYC verification
    // Not required during registration
    isNinVerified: {
      type: Boolean,
      default: false,
    },

    ninVerifiedAt: {
      type: Date,
      default: null,
    },

    ninHash: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },

    // Retained for compatibility with existing KYC services.
    // Do not populate during basic registration.
    pendingNin: {
      type: String,
      select: false,
    },

    identity: {
      firstName: { type: String },
      lastName: { type: String },
      dateOfBirth: { type: String },
      gender: { type: String },
      phone: { type: String },
    },

    // Phone verification
    isPhoneVerified: {
      type: Boolean,
      default: false,
    },

    phoneVerifiedAt: {
      type: Date,
    },

    // Email verification
    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    emailVerifiedAt: {
      type: Date,
    },

    verifiedAt: {
      type: Date,
    },

    termsAcceptedAt: {
      type: Date,
    },

    // OTP verification
    otp: {
      code: {
        type: String,
      },

      purpose: {
        type: String,
        enum: [
          'registration',
          'password_reset',
          'pin_reset',
          'login',
        ],
      },

      expiresAt: {
        type: Date,
      },

      sentAt: {
        type: Date,
      },

      attempts: {
        type: Number,
        default: 0,
      },

      verified: {
        type: Boolean,
        default: false,
      },
    },

    // Legacy registration compatibility
    pendingRegistration: {
      firstName: { type: String },
      lastName: { type: String },
      email: { type: String },
      phone: { type: String },
      password: { type: String, select: false },

      referredBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },

      referralCodeInput: {
        type: String,
      },

      createdAt: {
        type: Date,
      },
    },

    // Password reset
    passwordResetToken: {
      type: String,
    },

    passwordResetExpires: {
      type: Date,
    },

    // Beneficiaries
    beneficiaries: [
      {
        phone: { type: String },
        network: { type: String },
        nickname: { type: String },
        type: { type: String },
      },
    ],

    // Login tracking
    lastLoginAt: {
      type: Date,
    },

    lastLoginIP: {
      type: String,
    },

    lastLoginUserAgent: {
      type: String,
    },
  },

  {
    timestamps: true,

    // Prevent sensitive fields from appearing in JSON responses
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.pin;
        delete ret.otp;
        delete ret.ninHash;
        delete ret.pendingNin;
        delete ret.identity;
        delete ret.pendingRegistration;
        delete ret.passwordResetToken;
        delete ret.passwordResetExpires;
        delete ret.__v;

        return ret;
      },
    },
  }
);

// Do not create a TTL index on otp.expiresAt.
// It would delete the entire user document.

// Middleware
UserSchema.pre('save', async function () {
  // Hash password
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 12);
  }

  // Hash transaction PIN
  if (this.isModified('pin') && this.pin) {
    this.pin = await bcrypt.hash(this.pin, 12);
  }

  // Generate referral code
  if (!this.referralCode) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    for (let attempt = 0; attempt < 10; attempt++) {
      const suffix = Array.from(
        { length: 6 },
        () => alphabet[crypto.randomInt(alphabet.length)]
      ).join('');

      const code = `TUN-${suffix}`;

      const exists = await mongoose.models.User.exists({
        referralCode: code,
      });

      if (!exists) {
        this.referralCode = code;
        break;
      }
    }

    if (!this.referralCode) {
      throw new Error('Unable to generate referral code');
    }
  }
});

// Password comparison
UserSchema.methods.matchPassword = function (entered) {
  return bcrypt.compare(entered, this.password);
};

// Transaction PIN comparison
UserSchema.methods.matchPIN = function (entered) {
  if (!this.pin) return false;

  return bcrypt.compare(entered, this.pin);
};

// Clear OTP
UserSchema.methods.clearOTP = function () {
  this.otp = undefined;
};

// Verify email
UserSchema.methods.verifyEmail = async function () {
  this.isEmailVerified = true;
  this.emailVerifiedAt = new Date();
  this.verifiedAt = new Date();

  this.clearOTP();

  return this.save();
};

export default mongoose.model('User', UserSchema);