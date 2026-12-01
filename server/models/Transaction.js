import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    wallet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Wallet",
      required: true,
    },

    reference: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },

    idempotencyKey: {
      type: String,
      required: true,
      immutable: true,
    },

    type: {
      type: String,
      enum: [
        "wallet-funding",
        "airtime",
        "data",
        "electricity",
        "cable-tv",
        "exam-pin",
        "refund",
        "referral-bonus",
      ],
      required: true,
    },

    direction: {
      type: String,
      enum: ["credit", "debit"],
      required: true,
    },

    // All monetary values are stored in kobo
    amount: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    balanceBefore: {
      type: Number,
      min: 0,
      default: null,
    },

    balanceAfter: {
      type: Number,
      min: 0,
      default: null,
    },

    currency: {
      type: String,
      enum: ["NGN"],
      default: "NGN",
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "successful",
        "failed",
        "reversed",
      ],
      default: "pending",
    },

    provider: {
      type: String,
      default: "internal",
    },

    providerReference: {
      type: String,
      default: undefined,
    },

    // Monnify checkout URL
    paymentUrl: {
      type: String,
      default: null,
    },

    // Payment initialization status
    paymentInitializationStatus: {
      type: String,
      enum: [
        "not-started",
        "processing",
        "initialized",
        "requires-reconciliation",
      ],
      default: "not-started",
    },

    paymentInitializedAt: {
      type: Date,
      default: null,
    },

    // Separates sandbox and live transactions
    paymentEnvironment: {
      type: String,
      enum: ["sandbox", "live"],
      default: undefined,
      immutable: true,
    },

    originalTransaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      default: undefined,
    },

    failureReason: {
      type: String,
      default: "",
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Customer transaction history
transactionSchema.index({
  user: 1,
  createdAt: -1,
});

// Prevent duplicate transaction requests
transactionSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true }
);

// Prevent duplicate provider payments
transactionSchema.index(
  { provider: 1, providerReference: 1 },
  {
    unique: true,
    partialFilterExpression: {
      providerReference: { $type: "string" },
    },
  }
);

// Prevent duplicate refunds
transactionSchema.index(
  { originalTransaction: 1 },
  {
    unique: true,
    partialFilterExpression: {
      originalTransaction: { $type: "objectId" },
    },
  }
);

const Transaction = mongoose.model(
  "Transaction",
  transactionSchema
);

export default Transaction;