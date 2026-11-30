// controllers/transactionController.js
import Transaction from '../models/Transaction.js';
import { presentTransactions } from '../utils/presentTransaction.js';

const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;

/**
 * @desc    List the authenticated user's transactions (paginated, filterable)
 * @route   GET /api/transactions
 * @access  Private
 * @query   { limit?, cursor?, type?, status?, from?, to? }
 * @returns { success, data: PresentedTransaction[], pagination }
 */
export const listTransactions = async (req, res) => {
  try {
    const user = req.user;

    // ─── 1. Pagination ────────────────────────────────────────────────────
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || DEFAULT_LIMIT, 1),
      MAX_LIMIT
    );

    // ─── 2. Filters ───────────────────────────────────────────────────────
    const filter = { user: user._id };

    if (req.query.type) filter.type = req.query.type;
    if (req.query.status) filter.status = req.query.status;

    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
    }

    // Cursor-based pagination — cursor is the last createdAt we saw
    if (req.query.cursor) {
      filter.createdAt = {
        ...(filter.createdAt || {}),
        $lt: new Date(req.query.cursor),
      };
    }

    // ─── 3. Query ─────────────────────────────────────────────────────────
    // Fetch limit + 1 so we can tell whether there's a next page
    const docs = await Transaction.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const page = hasMore ? docs.slice(0, limit) : docs;
    const nextCursor = hasMore
      ? page[page.length - 1].createdAt.toISOString()
      : null;

    // ─── 4. Respond ───────────────────────────────────────────────────────
    return res.json({
      success: true,
      data: presentTransactions(page),
      pagination: {
        limit,
        hasMore,
        nextCursor,
      },
    });
  } catch (err) {
    console.error('List transactions error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not load transactions',
    });
  }
};

/**
 * @desc    Get a single transaction (owned by the authenticated user)
 * @route   GET /api/transactions/:id
 * @access  Private
 * @returns { success, data: PresentedTransaction & { metadata, providerRef } }
 */
export const getTransaction = async (req, res) => {
  try {
    const tx = await Transaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).lean();

    if (!tx) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    // Reuse the same presenter, then attach detail-only fields
    const presented = presentTransactions([tx])[0];
    presented.metadata = tx.meta || {};
    presented.providerRef = tx.providerRef || null;

    return res.json({
      success: true,
      data: presented,
    });
  } catch (err) {
    // Invalid ObjectId would throw a CastError
    if (err.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid transaction id',
      });
    }

    console.error('Get transaction error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not load transaction',
    });
  }
};