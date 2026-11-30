// models/Notification.js
import mongoose from 'mongoose';

// ─── ENUMS ─────────────────────────────────────────────────────────────────

export const NOTIFICATION_TYPES = {
  TRANSACTION: 'transaction',
  SYSTEM:      'system',
  PROMO:       'promo',
  SECURITY:    'security',
  KYC:         'kyc',
};

// ─── SCHEMA ────────────────────────────────────────────────────────────────

const NotificationSchema = new mongoose.Schema(
  {
    // Who receives this notification
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // Category — drives the icon and (optionally) grouping in the UI
    type: {
      type: String,
      enum: Object.values(NOTIFICATION_TYPES),
      default: NOTIFICATION_TYPES.SYSTEM,
      index: true,
    },

    // ─── Display ────────────────────────────────────────────────────────
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    // Optional icon override (Ionicons name the app renders)
    icon: {
      type: String,
      default: null,
    },

    // Optional image / banner URL for promo notifications
    imageUrl: {
      type: String,
      default: null,
    },

    // ─── Read state ─────────────────────────────────────────────────────
    read: {
      type: Boolean,
      default: false,
      index: true,
    },

    readAt: {
      type: Date,
      default: null,
    },

    // ─── Deep link ──────────────────────────────────────────────────────
    // The app uses this to route the user somewhere when they tap.
    // Example: { screen: 'TransactionDetail', params: { id: '65f...' } }
    action: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // ─── Optional metadata ──────────────────────────────────────────────
    // Free-form bag for whatever the caller wants to attach.
    // Examples:
    //   { transactionId, reference }
    //   { promoCode, discountPercent }
    //   { loginIp, device }
    meta: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    // ─── Optional expiry ────────────────────────────────────────────────
    // If set, the notification is hidden/deletable after this time.
    // Leave null for notifications that live forever.
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,     // adds createdAt + updatedAt
    versionKey: false,    // hide __v
  }
);

// ─── INDEXES ───────────────────────────────────────────────────────────────

// Primary list query:
//   "unread notifications for user X, newest first"
NotificationSchema.index({ user: 1, read: 1, createdAt: -1 });

// Secondary list query:
//   "all notifications for user X, newest first"
NotificationSchema.index({ user: 1, createdAt: -1 });

// TTL index — Mongo auto-deletes docs once expiresAt passes.
// `expireAfterSeconds: 0` means "delete when expiresAt <= now".
// Docs with expiresAt: null are ignored (no TTL).
NotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// ─── VIRTUALS ──────────────────────────────────────────────────────────────

/**
 * Convenience: is this notification still active?
 * A null expiresAt means "active forever".
 */
NotificationSchema.virtual('isActive').get(function () {
  if (!this.expiresAt) return true;
  return this.expiresAt > new Date();
});

// ─── METHODS ───────────────────────────────────────────────────────────────

/**
 * Mark this notification as read.
 * Idempotent — calling twice does nothing the second time.
 */
NotificationSchema.methods.markRead = async function () {
  if (this.read) return this;
  this.read = true;
  this.readAt = new Date();
  return this.save();
};

// ─── STATICS ───────────────────────────────────────────────────────────────

/**
 * Count a user's unread notifications.
 * Powers the bell badge on the dashboard.
 */
NotificationSchema.statics.unreadCountFor = function (userId) {
  return this.countDocuments({ user: userId, read: false });
};

/**
 * Mark every unread notification for a user as read.
 * Returns the Mongo update result.
 */
NotificationSchema.statics.markAllReadFor = function (userId) {
  return this.updateMany(
    { user: userId, read: false },
    { $set: { read: true, readAt: new Date() } }
  );
};

// ─── EXPORT ────────────────────────────────────────────────────────────────

const Notification = mongoose.model('Notification', NotificationSchema);

export default Notification;
export { Notification };