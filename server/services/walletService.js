import mongoose from "mongoose";

import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";

import generateReference from "../utils/generateReference.js";
import AppError from "../utils/AppError.js";
import { toNaira } from "../utils/money.js";

// Monnify integration
import monnifyConfig from "../config/monnify.js";

import {
  initializeMonnifyPayment,
} from "./monnifyService.js";

// ============================================================
// CONSTANTS
// ============================================================

const PURCHASE_TYPES = [
  "airtime",
  "data",
  "electricity",
  "cable-tv",
  "exam-pin",
];

const MAX_MONEY = Number.MAX_SAFE_INTEGER;

// ============================================================
// VALIDATE INTERNAL KOBO AMOUNT
// ============================================================

function validateAmount(amount) {
  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0
  ) {
    throw new AppError(
      "Invalid transaction amount",
      400
    );
  }
}

// ============================================================
// VALIDATE IDEMPOTENCY KEY
// ============================================================

function validateKey(key) {
  if (
    typeof key !== "string" ||
    !key.trim() ||
    key.length > 128
  ) {
    throw new AppError(
      "Invalid idempotency key",
      400
    );
  }
}

// ============================================================
// GET MONNIFY PAYMENT ENVIRONMENT
// ============================================================

function getPaymentEnvironment() {
  if (
    monnifyConfig.baseURL ===
    "https://sandbox.monnify.com"
  ) {
    return "sandbox";
  }

  if (
    monnifyConfig.baseURL ===
    "https://api.monnify.com"
  ) {
    return "live";
  }

  throw new AppError(
    "Payment provider is not configured",
    503
  );
}

// ============================================================
// EXECUTE MONGODB ATOMIC TRANSACTION
// ============================================================

async function runTransaction(operation) {
  const session =
    await mongoose.startSession();

  try {
    return await session.withTransaction(
      () => operation(session),
      {
        readConcern: {
          level: "snapshot",
        },

        writeConcern: {
          w: "majority",
        },
      }
    );
  } finally {
    await session.endSession();
  }
}

// ============================================================
// CREATE WALLET
// ============================================================

// Create a wallet if the customer does not already have one.

export async function createWallet(userId) {
  return Wallet.findOneAndUpdate(
    {
      user: userId,
    },
    {
      $setOnInsert: {
        user: userId,

        balance: 0,

        totalFunded: 0,

        totalSpent: 0,

        currency: "NGN",

        isLocked: false,
      },
    },
    {
      upsert: true,

      new: true,

      setDefaultsOnInsert: true,
    }
  );
}

// ============================================================
// GET CUSTOMER WALLET
// ============================================================

export async function getWallet(userId) {
  const wallet = await Wallet.findOne({
    user: userId,
  });

  if (!wallet) {
    throw new AppError(
      "Wallet not found",
      404
    );
  }

  return wallet;
}

// ============================================================
// FORMAT WALLET FOR FRONTEND
// ============================================================

// Database values are stored in kobo.
// API responses return monetary values in naira.

export function formatWallet(wallet) {
  return {
    id: wallet._id.toString(),

    balance: toNaira(wallet.balance),

    totalFunded: toNaira(
      wallet.totalFunded
    ),

    totalSpent: toNaira(
      wallet.totalSpent
    ),

    currency: wallet.currency,

    isLocked: wallet.isLocked,

    lastTransactionAt:
      wallet.lastTransactionAt,
  };
}

// ============================================================
// INITIALIZE WALLET FUNDING WITH MONNIFY
// ============================================================

export async function initializeFunding({
  userId,
  amount,
  idempotencyKey,
  customerName,
  customerEmail,
}) {
  validateAmount(amount);
  validateKey(idempotencyKey);

  // Validate customer information

  if (
    typeof customerName !== "string" ||
    !customerName.trim() ||
    typeof customerEmail !== "string" ||
    !customerEmail.trim()
  ) {
    throw new AppError(
      "Customer details are required",
      400
    );
  }

  const paymentEnvironment =
    getPaymentEnvironment();

  // Get customer wallet

  const wallet = await getWallet(userId);

  if (wallet.isLocked) {
    throw new AppError(
      "Your wallet is locked",
      403
    );
  }

  // --------------------------------------------------------
  // CHECK EXISTING FUNDING REQUEST
  // --------------------------------------------------------

  let transaction =
    await Transaction.findOne({
      user: userId,

      idempotencyKey,
    });

  // --------------------------------------------------------
  // CREATE PENDING FUNDING TRANSACTION
  // --------------------------------------------------------

  if (!transaction) {
    try {
      transaction =
        await Transaction.create({
          user: userId,

          wallet: wallet._id,

          reference:
            generateReference("FUND"),

          idempotencyKey,

          amount,

          type: "wallet-funding",

          direction: "credit",

          description: "Wallet Funding",

          currency: "NGN",

          status: "pending",

          provider: "monnify",

          paymentEnvironment,

          paymentInitializationStatus:
            "not-started",
        });
    } catch (error) {
      // Handle concurrent requests using the same key

      if (error.code !== 11000) {
        throw error;
      }

      transaction =
        await Transaction.findOne({
          user: userId,

          idempotencyKey,
        });

      if (!transaction) {
        throw new AppError(
          "Conflicting funding request",
          409
        );
      }
    }
  }

  // --------------------------------------------------------
  // VALIDATE EXISTING TRANSACTION
  // --------------------------------------------------------

  if (
    transaction.amount !== amount ||
    transaction.type !== "wallet-funding" ||
    transaction.direction !== "credit" ||
    transaction.provider !== "monnify"
  ) {
    throw new AppError(
      "Idempotency key already used",
      409
    );
  }

  // Prevent mixing sandbox and live transactions

  if (
    transaction.paymentEnvironment !==
    paymentEnvironment
  ) {
    throw new AppError(
      "Transaction belongs to another or unknown payment environment",
      409
    );
  }

  // --------------------------------------------------------
  // RETURN ALREADY COMPLETED TRANSACTION
  // --------------------------------------------------------

  if (transaction.status === "successful") {
    return transaction;
  }

  if (transaction.status !== "pending") {
    throw new AppError(
      "Transaction cannot be initialized",
      409
    );
  }

  // --------------------------------------------------------
  // RETURN EXISTING CHECKOUT URL
  // --------------------------------------------------------

  if (
    transaction.paymentUrl &&
    transaction.providerReference &&
    transaction.paymentInitializationStatus ===
      "initialized"
  ) {
    return transaction;
  }

  // --------------------------------------------------------
  // PREVENT CONCURRENT PAYMENT INITIALIZATION
  // --------------------------------------------------------

  const claimedTransaction =
    await Transaction.findOneAndUpdate(
      {
        _id: transaction._id,

        status: "pending",

        paymentInitializationStatus:
          "not-started",
      },
      {
        $set: {
          paymentInitializationStatus:
            "processing",
        },
      },
      {
        new: true,
      }
    );

  if (!claimedTransaction) {
    const currentTransaction =
      await Transaction.findById(
        transaction._id
      );

    if (
      currentTransaction?.status ===
      "successful"
    ) {
      return currentTransaction;
    }

    if (
      currentTransaction?.status ===
        "pending" &&
      currentTransaction?.paymentUrl &&
      currentTransaction?.providerReference &&
      currentTransaction.paymentInitializationStatus ===
        "initialized"
    ) {
      return currentTransaction;
    }

    throw new AppError(
      "Payment initialization is processing or requires reconciliation",
      409
    );
  }

  // --------------------------------------------------------
  // INITIALIZE MONNIFY PAYMENT
  // --------------------------------------------------------

  try {
    const payment =
      await initializeMonnifyPayment({
        // Monnify expects naira, not kobo

        amount: toNaira(
          claimedTransaction.amount
        ),

        customerName:
          customerName.trim(),

        customerEmail:
          customerEmail.trim().toLowerCase(),

        paymentReference:
          claimedTransaction.reference,
      });

    // ------------------------------------------------------
    // VALIDATE MONNIFY RESPONSE
    // ------------------------------------------------------

    if (
      !payment ||
      payment.paymentReference !==
        claimedTransaction.reference ||
      typeof payment.transactionReference !==
        "string" ||
      !payment.transactionReference.trim() ||
      typeof payment.checkoutUrl !== "string" ||
      !payment.checkoutUrl.trim()
    ) {
      throw new Error(
        "Invalid Monnify payment response"
      );
    }

    const checkoutUrl = new URL(
      payment.checkoutUrl
    );

    if (
      checkoutUrl.protocol !== "https:" ||
      checkoutUrl.username ||
      checkoutUrl.password
    ) {
      throw new Error(
        "Invalid Monnify checkout URL"
      );
    }

    // ------------------------------------------------------
    // SAVE MONNIFY PAYMENT DETAILS
    // ------------------------------------------------------

    const updatedTransaction =
      await Transaction.findOneAndUpdate(
        {
          _id: claimedTransaction._id,

          status: "pending",

          paymentInitializationStatus:
            "processing",

          $or: [
            {
              providerReference: {
                $exists: false,
              },
            },
            {
              providerReference:
                payment.transactionReference,
            },
          ],
        },
        {
          $set: {
            providerReference:
              payment.transactionReference,

            paymentUrl:
              payment.checkoutUrl,

            paymentInitializationStatus:
              "initialized",

            paymentInitializedAt:
              new Date(),

            failureReason: "",
          },
        },
        {
          new: true,

          runValidators: true,
        }
      );

    // Handle a payment completed concurrently
    // by the Monnify webhook.

    if (!updatedTransaction) {
      const currentTransaction =
        await Transaction.findById(
          claimedTransaction._id
        );

      if (
        currentTransaction?.status ===
          "successful" &&
        currentTransaction.providerReference ===
          payment.transactionReference
      ) {
        return currentTransaction;
      }

      throw new Error(
        "Unable to save payment details"
      );
    }

    console.info(
      "Monnify payment initialized:",
      updatedTransaction.reference
    );

    return updatedTransaction;

  } catch (error) {
    // ------------------------------------------------------
    // HANDLE PAYMENT INITIALIZATION FAILURE
    // ------------------------------------------------------

    // Do not automatically initialize another payment.
    // Monnify may have accepted the original request
    // before a network or database failure occurred.

    try {
      await Transaction.updateOne(
        {
          _id: claimedTransaction._id,

          status: "pending",

          paymentInitializationStatus:
            "processing",
        },
        {
          $set: {
            paymentInitializationStatus:
              "requires-reconciliation",

            failureReason:
              "Payment initialization could not be confirmed",
          },
        }
      );
    } catch (databaseError) {
      console.error(
        "Unable to update payment initialization status:",
        databaseError.name
      );
    }

    console.error(
      "Monnify payment initialization failed:",
      {
        reference:
          claimedTransaction.reference,

        error: error.name,

        status: error.response?.status,
      }
    );

    throw new AppError(
      `Unable to confirm payment initialization. Contact support with reference: ${claimedTransaction.reference}`,
      503
    );
  }
}

// ============================================================
// CREDIT WALLET AFTER VERIFIED PAYMENT
// ============================================================

// INTERNAL SERVICE ONLY.
//
// This function must only be called after the payment
// has been independently verified with Monnify.

export async function creditWallet({
  reference,
  verifiedAmount,
  providerReference,
}) {
  validateAmount(verifiedAmount);

  if (
    typeof reference !== "string" ||
    !reference.trim()
  ) {
    throw new AppError(
      "Funding reference is required",
      400
    );
  }

  if (
    typeof providerReference !== "string" ||
    !providerReference.trim()
  ) {
    throw new AppError(
      "Provider reference is required",
      400
    );
  }

  const paymentEnvironment =
    getPaymentEnvironment();

  return runTransaction(
    async (session) => {
      // ----------------------------------------------------
      // FIND FUNDING TRANSACTION
      // ----------------------------------------------------

      const transaction =
        await Transaction.findOne({
          reference,

          type: "wallet-funding",

          direction: "credit",

          provider: "monnify",

          paymentEnvironment,
        }).session(session);

      if (!transaction) {
        throw new AppError(
          "Funding transaction not found",
          404
        );
      }

      // ----------------------------------------------------
      // VALIDATE PAYMENT AMOUNT
      // ----------------------------------------------------

      if (
        transaction.amount !==
        verifiedAmount
      ) {
        throw new AppError(
          "Payment amount does not match",
          409
        );
      }

      // ----------------------------------------------------
      // VALIDATE PROVIDER REFERENCE
      // ----------------------------------------------------

      if (
        transaction.providerReference &&
        transaction.providerReference !==
          providerReference
      ) {
        throw new AppError(
          "Conflicting payment reference",
          409
        );
      }

      // ----------------------------------------------------
      // PREVENT DUPLICATE WALLET CREDITS
      // ----------------------------------------------------

      if (
        transaction.status ===
        "successful"
      ) {
        if (
          transaction.providerReference !==
          providerReference
        ) {
          throw new AppError(
            "Conflicting payment reference",
            409
          );
        }

        return transaction;
      }

      if (
        transaction.status !== "pending"
      ) {
        throw new AppError(
          "Transaction cannot be credited",
          409
        );
      }

      // ----------------------------------------------------
      // CREDIT CUSTOMER WALLET ATOMICALLY
      // ----------------------------------------------------

      const walletBefore =
        await Wallet.findOneAndUpdate(
          {
            _id: transaction.wallet,

            user: transaction.user,

            currency:
              transaction.currency,

            balance: {
              $lte:
                MAX_MONEY -
                verifiedAmount,
            },

            totalFunded: {
              $lte:
                MAX_MONEY -
                verifiedAmount,
            },
          },
          {
            $inc: {
              balance: verifiedAmount,

              totalFunded:
                verifiedAmount,
            },

            $set: {
              lastTransactionAt:
                new Date(),
            },
          },
          {
            new: false,

            session,
          }
        );

      if (!walletBefore) {
        throw new AppError(
          "Wallet cannot be credited",
          409
        );
      }

      // ----------------------------------------------------
      // COMPLETE FUNDING TRANSACTION
      // ----------------------------------------------------

      transaction.balanceBefore =
        walletBefore.balance;

      transaction.balanceAfter =
        walletBefore.balance +
        verifiedAmount;

      transaction.status =
        "successful";

      transaction.providerReference =
        providerReference;

      transaction.completedAt =
        new Date();

      transaction.failureReason = "";

      await transaction.save({
        session,
      });

      return transaction;
    }
  );
}

// ============================================================
// DEBIT WALLET FOR SERVICE PURCHASE
// ============================================================

// INTERNAL SERVICE ONLY.
//
// Used for airtime, data, electricity,
// cable TV and examination PIN purchases.

export async function debitWallet({
  userId,
  amount,
  type,
  description,
  idempotencyKey,
}) {
  validateAmount(amount);
  validateKey(idempotencyKey);

  // Prevent collisions with internal refund keys.

  if (idempotencyKey.startsWith("refund:")) {
    throw new AppError(
      "Invalid idempotency key",
      400
    );
  }

  if (!PURCHASE_TYPES.includes(type)) {
    throw new AppError(
      "Invalid transaction type",
      400
    );
  }

  if (
    typeof description !== "string" ||
    !description.trim()
  ) {
    throw new AppError(
      "Transaction description is required",
      400
    );
  }

  return runTransaction(
    async (session) => {
      // ----------------------------------------------------
      // CHECK EXISTING DEBIT REQUEST
      // ----------------------------------------------------

      const existing =
        await Transaction.findOne({
          user: userId,

          idempotencyKey,
        }).session(session);

      if (existing) {
        if (
          existing.amount !== amount ||
          existing.type !== type ||
          existing.direction !== "debit" ||
          existing.description !==
            description.trim()
        ) {
          throw new AppError(
            "Idempotency key already used",
            409
          );
        }

        return existing;
      }

      // ----------------------------------------------------
      // CHECK BALANCE AND DEBIT WALLET
      // ----------------------------------------------------

      const walletBefore =
        await Wallet.findOneAndUpdate(
          {
            user: userId,

            isLocked: false,

            balance: {
              $gte: amount,
            },
          },
          {
            $inc: {
              balance: -amount,
            },

            $set: {
              lastTransactionAt:
                new Date(),
            },
          },
          {
            new: false,

            session,
          }
        );

      if (!walletBefore) {
        throw new AppError(
          "Insufficient balance or wallet unavailable",
          409
        );
      }

      // ----------------------------------------------------
      // CREATE PENDING DEBIT TRANSACTION
      // ----------------------------------------------------

      const [transaction] =
        await Transaction.create(
          [
            {
              user: userId,

              wallet:
                walletBefore._id,

              reference:
                generateReference(
                  "DEBIT"
                ),

              idempotencyKey,

              amount,

              type,

              direction: "debit",

              description:
                description.trim(),

              balanceBefore:
                walletBefore.balance,

              balanceAfter:
                walletBefore.balance -
                amount,

              status: "pending",
            },
          ],
          {
            session,
          }
        );

      return transaction;
    }
  );
}

// ============================================================
// COMPLETE SUCCESSFUL SERVICE PURCHASE
// ============================================================

// INTERNAL SERVICE ONLY.
//
// Call after the VTU provider confirms
// that the service purchase was successful.

export async function completeDebit(
  reference
) {
  return runTransaction(
    async (session) => {
      const transaction =
        await Transaction.findOne({
          reference,

          direction: "debit",
        }).session(session);

      if (!transaction) {
        throw new AppError(
          "Transaction not found",
          404
        );
      }

      // Prevent duplicate completion

      if (
        transaction.status ===
        "successful"
      ) {
        return transaction;
      }

      if (
        transaction.status !== "pending"
      ) {
        throw new AppError(
          "Transaction cannot be completed",
          409
        );
      }

      // Update total amount spent

      const wallet =
        await Wallet.findOneAndUpdate(
          {
            _id: transaction.wallet,

            user: transaction.user,

            totalSpent: {
              $lte:
                MAX_MONEY -
                transaction.amount,
            },
          },
          {
            $inc: {
              totalSpent:
                transaction.amount,
            },
          },
          {
            new: true,

            session,
          }
        );

      if (!wallet) {
        throw new AppError(
          "Wallet unavailable",
          409
        );
      }

      // Complete transaction

      transaction.status =
        "successful";

      transaction.completedAt =
        new Date();

      await transaction.save({
        session,
      });

      return transaction;
    }
  );
}

// ============================================================
// REVERSE FAILED SERVICE PURCHASE
// ============================================================

// INTERNAL SERVICE ONLY.
//
// Refund the customer's wallet after confirming
// that the purchase failed or was reversed.

export async function reverseTransaction({
  reference,
  reason = "Service purchase failed",
}) {
  return runTransaction(
    async (session) => {
      // ----------------------------------------------------
      // FIND ORIGINAL DEBIT TRANSACTION
      // ----------------------------------------------------

      const original =
        await Transaction.findOne({
          reference,

          direction: "debit",
        }).session(session);

      if (!original) {
        throw new AppError(
          "Original transaction not found",
          404
        );
      }

      // ----------------------------------------------------
      // PREVENT DUPLICATE REFUNDS
      // ----------------------------------------------------

      const existingRefund =
        await Transaction.findOne({
          originalTransaction:
            original._id,
        }).session(session);

      if (existingRefund) {
        return existingRefund;
      }

      if (
        ![
          "pending",
          "successful",
        ].includes(original.status)
      ) {
        throw new AppError(
          "Transaction cannot be reversed",
          409
        );
      }

      const wasSuccessful =
        original.status ===
        "successful";

      // ----------------------------------------------------
      // PREPARE WALLET REFUND
      // ----------------------------------------------------

      const filter = {
        _id: original.wallet,

        user: original.user,

        balance: {
          $lte:
            MAX_MONEY -
            original.amount,
        },
      };

      if (wasSuccessful) {
        filter.totalSpent = {
          $gte: original.amount,
        };
      }

      // ----------------------------------------------------
      // REFUND CUSTOMER WALLET
      // ----------------------------------------------------

      const walletBefore =
        await Wallet.findOneAndUpdate(
          filter,
          {
            $inc: {
              balance:
                original.amount,

              totalSpent:
                wasSuccessful
                  ? -original.amount
                  : 0,
            },

            $set: {
              lastTransactionAt:
                new Date(),
            },
          },
          {
            new: false,

            session,
          }
        );

      if (!walletBefore) {
        throw new AppError(
          "Unable to reverse transaction",
          409
        );
      }

      // ----------------------------------------------------
      // CREATE REFUND TRANSACTION
      // ----------------------------------------------------

      const [refund] =
        await Transaction.create(
          [
            {
              user: original.user,

              wallet:
                original.wallet,

              reference:
                generateReference(
                  "REFUND"
                ),

              idempotencyKey:
                `refund:${original._id}`,

              originalTransaction:
                original._id,

              amount:
                original.amount,

              type: "refund",

              direction: "credit",

              description:
                `Refund: ${original.description}`,

              balanceBefore:
                walletBefore.balance,

              balanceAfter:
                walletBefore.balance +
                original.amount,

              status: "successful",

              completedAt:
                new Date(),
            },
          ],
          {
            session,
          }
        );

      // ----------------------------------------------------
      // MARK ORIGINAL TRANSACTION AS REVERSED
      // ----------------------------------------------------

      original.status =
        "reversed";

      original.failureReason =
        reason;

      original.completedAt =
        new Date();

      await original.save({
        session,
      });

      return refund;
    }
  );
}

// ============================================================
// LOCK CUSTOMER WALLET
// ============================================================

// ADMIN SERVICE ONLY.

export async function lockWallet(
  userId,
  reason
) {
  const wallet =
    await Wallet.findOneAndUpdate(
      {
        user: userId,
      },
      {
        $set: {
          isLocked: true,

          lockReason:
            reason ||
            "Security restriction",
        },
      },
      {
        new: true,
      }
    );

  if (!wallet) {
    throw new AppError(
      "Wallet not found",
      404
    );
  }

  return wallet;
}

// ============================================================
// UNLOCK CUSTOMER WALLET
// ============================================================

// ADMIN SERVICE ONLY.

export async function unlockWallet(
  userId
) {
  const wallet =
    await Wallet.findOneAndUpdate(
      {
        user: userId,
      },
      {
        $set: {
          isLocked: false,

          lockReason: "",
        },
      },
      {
        new: true,
      }
    );

  if (!wallet) {
    throw new AppError(
      "Wallet not found",
      404
    );
  }

  return wallet;
}