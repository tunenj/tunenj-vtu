// controllers/dashboardController.js
import Wallet from '../models/Wallet.js';
import Transaction from '../models/Transaction.js';
import Notification from '../models/Notification.js';

const RECENT_LIMIT = 5;

export const getDashboard = async (req, res) => {
  try {
    const user = req.user; // set by protect

    // Fire all four queries in parallel — no waterfall
    const [wallet, unreadCount, recentTransactions] = await Promise.all([
      Wallet.findOne({ user: user._id }).select('balance currency accountNumber updatedAt'),

      Notification.countDocuments({ user: user._id, read: false }),

      Transaction.find({ user: user._id })
        .sort({ occurredAt: -1 })
        .limit(RECENT_LIMIT)
        .select('type title subtitle amount currency status occurredAt'),
    ]);

    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: 'Wallet not found for this account',
      });
    }

    return res.json({
      success: true,
      data: {
        user: {
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phone,
          referralCode: user.referralCode,
        },
        wallet: {
          balance: wallet.balance,
          currency: wallet.currency || 'NGN',
          accountNumber: wallet.accountNumber || user.phone,
          updatedAt: wallet.updatedAt,
        },
        notifications: {
          unreadCount,
        },
        recentTransactions: recentTransactions.map((t) => ({
          id: t._id,
          type: t.type,
          title: t.title,
          subtitle: t.subtitle,
          amount: t.amount,
          currency: t.currency || 'NGN',
          status: t.status,
          occurredAt: t.occurredAt,
        })),
      },
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not load dashboard',
    });
  }
};