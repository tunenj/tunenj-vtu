import Transaction from "../models/Transaction.js";

import AppError from "../utils/AppError.js";
import { toNaira } from "../utils/money.js";

const VALID_STATUSES = [
  "pending",
  "successful",
  "failed",
  "reversed",
];

const VALID_TYPES = [
  "wallet-funding",
  "airtime",
  "data",
  "electricity",
  "cable-tv",
  "exam-pin",
  "refund",
  "referral-bonus",
];

export function formatTransaction(transaction) {
  return {
    id: transaction._id.toString(),
    reference: transaction.reference,
    description: transaction.description,
    type: transaction.type,
    amount: toNaira(transaction.amount),
    direction: transaction.direction,
    status: transaction.status,

    balanceBefore:
      transaction.balanceBefore == null
        ? null
        : toNaira(transaction.balanceBefore),

    balanceAfter:
      transaction.balanceAfter == null
        ? null
        : toNaira(transaction.balanceAfter),

    currency: transaction.currency,
    createdAt: transaction.createdAt,
    completedAt: transaction.completedAt,
  };
}

// Get customer transactions
export async function getTransactions(
  userId,
  query = {}
) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10000 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new AppError("Invalid pagination", 400);
  }

  const filter = {
    user: userId,
  };

  if (query.status) {
    if (!VALID_STATUSES.includes(query.status)) {
      throw new AppError("Invalid status", 400);
    }

    filter.status = query.status;
  }

  if (query.type) {
    if (!VALID_TYPES.includes(query.type)) {
      throw new AppError("Invalid type", 400);
    }

    filter.type = query.type;
  }

  if (query.search) {
    if (
      typeof query.search !== "string" ||
      query.search.length > 100
    ) {
      throw new AppError("Invalid search query", 400);
    }

    const search = query.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    filter.$or = [
      {
        reference: {
          $regex: search,
          $options: "i",
        },
      },
      {
        description: {
          $regex: search,
          $options: "i",
        },
      },
    ];
  }

  if (query.startDate || query.endDate) {
    filter.createdAt = {};

    if (query.startDate) {
      const startDate = new Date(query.startDate);

      if (Number.isNaN(startDate.getTime())) {
        throw new AppError("Invalid start date", 400);
      }

      filter.createdAt.$gte = startDate;
    }

    if (query.endDate) {
      const endDate = new Date(query.endDate);

      if (Number.isNaN(endDate.getTime())) {
        throw new AppError("Invalid end date", 400);
      }

      filter.createdAt.$lte = endDate;
    }
  }

  const skip = (page - 1) * limit;

  const [transactions, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Transaction.countDocuments(filter),
  ]);

  return {
    transactions: transactions.map(formatTransaction),

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// Get a specific customer transaction
export async function getTransaction(
  userId,
  reference
) {
  const transaction = await Transaction.findOne({
    user: userId,
    reference,
  });

  if (!transaction) {
    throw new AppError(
      "Transaction not found",
      404
    );
  }

  return formatTransaction(transaction);
}

// Get recent transactions
export async function getRecentTransactions(userId) {
  const transactions = await Transaction.find({
    user: userId,
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(5)
    .lean();

  return transactions.map(formatTransaction);
}