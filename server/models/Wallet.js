// models/Wallet.js
import mongoose from 'mongoose';

const WalletSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },

    balance: {
      type: Number,
      default: 0,
      min: 0,
    },

    currency: {
      type: String,
      default: 'NGN',
      uppercase: true,
      trim: true,
    },

    // Optional virtual account
    // Created separately after appropriate KYC verification
    virtualAccount: {
      accountNumber: {
        type: String,
        default: null,
      },

      bankName: {
        type: String,
        default: null,
      },

      accountName: {
        type: String,
        default: null,
      },

      provider: {
        type: String,
        default: null,
      },

      reference: {
        type: String,
        default: null,
      },

      createdAt: {
        type: Date,
        default: null,
      },
    },

    // Wallet locking
    isLocked: {
      type: Boolean,
      default: false,
    },

    lockedReason: {
      type: String,
      default: null,
    },

    // Transaction summaries
    totals: {
      funded: {
        type: Number,
        default: 0,
      },

      spent: {
        type: Number,
        default: 0,
      },

      withdrawals: {
        type: Number,
        default: 0,
      },
    },
  },

  {
    timestamps: true,
    versionKey: false,
  }
);

// Unique virtual account numbers
WalletSchema.index(
  { 'virtualAccount.accountNumber': 1 },
  {
    unique: true,
    partialFilterExpression: {
      'virtualAccount.accountNumber': {
        $type: 'string',
      },
    },
  }
);

// Create wallet without a virtual account
WalletSchema.statics.ensureWallet = async function (userId) {
  return this.findOneAndUpdate(
    { user: userId },
    {
      $setOnInsert: {
        user: userId,
        balance: 0,
        currency: 'NGN',
      },
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    }
  );
};

// Credit wallet
WalletSchema.statics.credit = async function (userId, amount) {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Credit amount must be positive');
  }

  return this.findOneAndUpdate(
    { user: userId },
    {
      $inc: {
        balance: amount,
        'totals.funded': amount,
      },
    },
    {
      new: true,
    }
  );
};

// Debit wallet
WalletSchema.statics.debit = async function (userId, amount) {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Debit amount must be positive');
  }

  return this.findOneAndUpdate(
    {
      user: userId,
      balance: { $gte: amount },
      isLocked: false,
    },
    {
      $inc: {
        balance: -amount,
        'totals.spent': amount,
      },
    },
    {
      new: true,
    }
  );
};

// Attach a virtual account later
WalletSchema.methods.attachVirtualAccount = async function (account) {
  if (this.virtualAccount?.accountNumber) {
    throw new Error('Wallet already has a virtual account');
  }

  if (!account?.accountNumber?.trim()) {
    throw new Error('Valid account number is required');
  }

  this.virtualAccount = {
    accountNumber: account.accountNumber.trim(),
    bankName: account.bankName,
    accountName: account.accountName,
    provider: account.provider,
    reference: account.reference,
    createdAt: new Date(),
  };

  return this.save();
};

// Lock wallet
WalletSchema.methods.lock = function (reason = null) {
  this.isLocked = true;
  this.lockedReason = reason;

  return this.save();
};

// Unlock wallet
WalletSchema.methods.unlock = function () {
  this.isLocked = false;
  this.lockedReason = null;

  return this.save();
};

export default mongoose.model('Wallet', WalletSchema);