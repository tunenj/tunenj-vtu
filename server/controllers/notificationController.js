// controllers/notificationController.js
import Notification from '../models/Notification.js';

const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;

/**
 * @desc    List the authenticated user's notifications (paginated)
 * @route   GET /api/notifications
 * @access  Private
 * @query   { limit?, cursor?, unreadOnly? }
 * @returns { success, data: Notification[], pagination, meta: { unreadCount } }
 */
export const listNotifications = async (req, res) => {
  try {
    const user = req.user;

    // ─── 1. Pagination ────────────────────────────────────────────────────
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || DEFAULT_LIMIT, 1),
      MAX_LIMIT
    );

    // ─── 2. Filters ───────────────────────────────────────────────────────
    const filter = { user: user._id };

    if (req.query.unreadOnly === 'true' || req.query.unreadOnly === true) {
      filter.read = false;
    }

    // Cursor-based pagination — cursor is the last createdAt we saw
    if (req.query.cursor) {
      filter.createdAt = { $lt: new Date(req.query.cursor) };
    }

    // ─── 3. Query ─────────────────────────────────────────────────────────
    // Fetch limit + 1 so we can tell whether there's a next page.
    // Also fetch unreadCount in parallel so the badge stays in sync.
    const [docs, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit + 1)
        .lean(),

      Notification.countDocuments({ user: user._id, read: false }),
    ]);

    const hasMore = docs.length > limit;
    const page = hasMore ? docs.slice(0, limit) : docs;
    const nextCursor = hasMore
      ? page[page.length - 1].createdAt.toISOString()
      : null;

    // ─── 4. Respond ───────────────────────────────────────────────────────
    return res.json({
      success: true,
      data: page.map(presentNotification),
      pagination: {
        limit,
        hasMore,
        nextCursor,
      },
      meta: {
        unreadCount,
      },
    });
  } catch (err) {
    console.error('List notifications error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not load notifications',
    });
  }
};

/**
 * @desc    Mark a single notification as read
 * @route   POST /api/notifications/:id/read
 * @access  Private
 * @returns { success, data: { id, read: true } }
 */
export const markRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: { read: true, readAt: new Date() } },
      { new: true }
    ).lean();

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    return res.json({
      success: true,
      data: {
        id: String(notification._id),
        read: true,
        readAt: notification.readAt,
      },
    });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification id',
      });
    }
    console.error('Mark notification read error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not update notification',
    });
  }
};

/**
 * @desc    Mark every unread notification as read
 * @route   POST /api/notifications/read-all
 * @access  Private
 * @returns { success, data: { modifiedCount, unreadCount: 0 } }
 */
export const markAllRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { user: req.user._id, read: false },
      { $set: { read: true, readAt: new Date() } }
    );

    return res.json({
      success: true,
      data: {
        modifiedCount: result.modifiedCount,
        unreadCount: 0,
      },
    });
  } catch (err) {
    console.error('Mark all notifications read error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not update notifications',
    });
  }
};

/**
 * @desc    Delete a single notification
 * @route   DELETE /api/notifications/:id
 * @access  Private
 * @returns { success, data: { id } }
 */
export const deleteNotification = async (req, res) => {
  try {
    const result = await Notification.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    }).lean();

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    return res.json({
      success: true,
      data: { id: String(result._id) },
    });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification id',
      });
    }
    console.error('Delete notification error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not delete notification',
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────
// Presenter — maps a raw Notification doc to the shape the app expects
// ─────────────────────────────────────────────────────────────────────────

const presentNotification = (n) => ({
  id: String(n._id),
  type: n.type,                          // 'transaction' | 'system' | 'promo'
  title: n.title,
  body: n.body,
  read: Boolean(n.read),
  readAt: n.readAt || null,
  createdAt: n.createdAt,
  // Optional deep link — the app uses this to route to a screen
  action: n.action || null,              // { screen: 'TransactionDetail', params: { id: '...' } }
  // Optional icon hint for the list
  icon: n.icon || iconForType(n.type),
});

const iconForType = (type) => {
  switch (type) {
    case 'transaction': return 'receipt';
    case 'system':      return 'information-circle';
    case 'promo':       return 'gift';
    default:            return 'notifications';
  }
};