// models/Transaction.js
import mongoose from 'mongoose';
import { TX_STATUS, TX_TYPES } from '../config/constants.js';

const TransactionSchema = new mongoose.Schema(
  {
    user:        { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type:        { type: String, enum: Object.values(TX_TYPES), required: true },
    amount:      { type: Number, required: true },
    phone:       { type: String },
    network:     { type: String },
    dataplan:    { type: String },
    reference:   { type: String, unique: true },
    status:      { type: String, enum: Object.values(TX_STATUS), default: TX_STATUS.PENDING },
    providerRef: { type: String },
    meta:        { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

// Powers: "recent transactions for user X, newest first"
TransactionSchema.index({ user: 1, createdAt: -1 });

// Optional: filter by status in the "See all" screen
TransactionSchema.index({ user: 1, status: 1, createdAt: -1 });

export default mongoose.model('Transaction', TransactionSchema);