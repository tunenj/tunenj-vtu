import * as walletService from "../services/walletService.js";

import {
  getTransactions,
  getTransaction,
  formatTransaction,
} from "../services/transactionService.js";

import { toKobo, toNaira } from "../utils/money.js";

import AppError from "../utils/AppError.js";

const MIN_FUNDING = 10000;     // ₦100
const MAX_FUNDING = 10000000;  // ₦100,000

// ============================================================
// CENTRALIZED ERROR HANDLING
// ============================================================

function handleError(res, error) {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      success: false,

      message: error.message,
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,

      message: "Duplicate transaction request",
    });
  }

  console.error(
    "Wallet operation failed:",
    error.name
  );

  return res.status(500).json({
    success: false,

    message:
      "Unable to complete wallet operation",
  });
}

// ============================================================
// GET AUTHENTICATED USER ID
// ============================================================

function getUserId(req) {
  const userId =
    req.user?._id || req.user?.id;

  if (!userId) {
    throw new AppError(
      "Unauthorized request",
      401
    );
  }

  return userId;
}

// ============================================================
// GET CUSTOMER DETAILS
// ============================================================

function getCustomerDetails(req) {
  const customerName = [
    req.user?.firstName,
    req.user?.lastName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  const customerEmail =
    req.user?.email?.trim().toLowerCase();

  if (!customerName || !customerEmail) {
    throw new AppError(
      "Please complete your account profile",
      400
    );
  }

  return {
    customerName,
    customerEmail,
  };
}

// ============================================================
// GET /api/wallet
// ============================================================

export async function getWallet(req, res) {
  try {
    const userId = getUserId(req);

    const wallet =
      await walletService.getWallet(userId);

    return res.status(200).json({
      success: true,

      message:
        "Wallet retrieved successfully",

      data:
        walletService.formatWallet(wallet),
    });
  } catch (error) {
    return handleError(res, error);
  }
}

// ============================================================
// GET /api/wallet/balance
// ============================================================

export async function getBalance(req, res) {
  try {
    const userId = getUserId(req);

    const wallet =
      await walletService.getWallet(userId);

    return res.status(200).json({
      success: true,

      message:
        "Balance retrieved successfully",

      data: {
        balance: toNaira(wallet.balance),

        currency: wallet.currency,

        isLocked: wallet.isLocked,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
}

// ============================================================
// POST /api/wallet/fund
// ============================================================

export async function fundWallet(req, res) {
  try {
    const userId = getUserId(req);

    const {
      customerName,
      customerEmail,
    } = getCustomerDetails(req);

    let amount;

    // Convert funding amount from naira to kobo

    try {
      amount = toKobo(req.body?.amount);
    } catch {
      throw new AppError(
        "Please provide a valid funding amount",
        400
      );
    }

    // Validate minimum funding amount

    if (amount < MIN_FUNDING) {
      throw new AppError(
        "Minimum funding amount is ₦100",
        400
      );
    }

    // Validate maximum funding amount

    if (amount > MAX_FUNDING) {
      throw new AppError(
        "Maximum funding amount is ₦100,000",
        400
      );
    }

    // Validate idempotency key

    const idempotencyKey =
      req.get("Idempotency-Key");

    if (
      !idempotencyKey ||
      !idempotencyKey.trim()
    ) {
      throw new AppError(
        "Idempotency-Key header is required",
        400
      );
    }

    if (idempotencyKey.length > 128) {
      throw new AppError(
        "Invalid idempotency key",
        400
      );
    }

    // Initialize Monnify payment

    const transaction =
      await walletService.initializeFunding({
        userId,

        amount,

        idempotencyKey,

        customerName,

        customerEmail,
      });

    const paymentAvailable =
      transaction.status === "pending" &&
      transaction.paymentInitializationStatus ===
        "initialized" &&
      Boolean(transaction.paymentUrl);

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    // Return payment details

    return res.status(200).json({
      success: true,

      message:
        transaction.status === "successful"
          ? "Payment already completed"
          : "Payment initialized successfully",

      data: {
        ...formatTransaction(transaction),

        provider: transaction.provider,

        providerReference:
          transaction.providerReference || null,

        paymentUrl:
          paymentAvailable
            ? transaction.paymentUrl
            : null,

        paymentAvailable,

        paymentInitializationStatus:
          transaction.paymentInitializationStatus,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
}

// ============================================================
// GET /api/wallet/transactions
// ============================================================

export async function getWalletTransactions(
  req,
  res
) {
  try {
    const userId = getUserId(req);

    const data = await getTransactions(
      userId,
      req.query
    );

    return res.status(200).json({
      success: true,

      message:
        "Transactions retrieved successfully",

      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

// ============================================================
// GET /api/wallet/verify/:reference
// ============================================================

// Read the locally recorded payment status.
// The verified Monnify webhook updates this status.

export async function verifyFunding(req, res) {
  try {
    const userId = getUserId(req);

    const reference =
      req.params.reference?.trim();

    if (!reference) {
      throw new AppError(
        "Funding reference is required",
        400
      );
    }

    const transaction =
      await getTransaction(
        userId,
        reference
      );

    if (
      transaction.type !== "wallet-funding"
    ) {
      throw new AppError(
        "Funding transaction not found",
        404
      );
    }

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Funding status retrieved successfully",

      data: transaction,
    });
  } catch (error) {
    return handleError(res, error);
  }
}