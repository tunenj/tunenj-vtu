// utils/presentTransaction.js
import {
  TX_TYPES,
  TX_STATUS_LABELS,
  TX_TYPE_LABELS,
  TX_TYPE_ICONS,
} from '../config/constants.js';

// ─── TYPES THAT CREDIT THE WALLET ──────────────────────────────────────────
// Everything else is treated as a debit.

const CREDIT_TYPES = new Set([
  TX_TYPES.WALLET_FUND,
  // add TX_TYPES.REFUND, TX_TYPES.REWARD, etc. here as you add them
]);

// ─── NETWORK PRETTY-PRINTER ────────────────────────────────────────────────
// Storage: 'mtn' | 'airtel' | 'glo' | '9mobile' | 'smile'
// Display: 'MTN' | 'Airtel' | 'Glo' | '9mobile' | 'Smile'

const NETWORK_DISPLAY = {
  mtn:      'MTN',
  airtel:   'Airtel',
  glo:      'Glo',
  '9mobile': '9mobile',
  smile:    'Smile',
};

const prettyNetwork = (id) => {
  if (!id) return null;
  const key = String(id).toLowerCase();
  return NETWORK_DISPLAY[key] || String(id).toUpperCase();
};

// ─── MASKING ───────────────────────────────────────────────────────────────
// "4512886890" → "4512 ••• 890"
// Keeps first 4 and last 3, hides the middle.
// Short values (< 6 chars) are returned untouched.

const maskId = (value) => {
  if (value === undefined || value === null) return null;
  const s = String(value);
  if (s.length <= 6) return s;
  return `${s.slice(0, 4)} ••• ${s.slice(-3)}`;
};

// ─── TITLE BUILDER ─────────────────────────────────────────────────────────
// Row title (bold line on the left of the transaction)

const buildTitle = (tx) => {
  switch (tx.type) {
    case TX_TYPES.DATA:
      if (tx.dataplan) {
        return `${prettyNetwork(tx.network) || 'Data'} ${tx.dataplan}`;
      }
      return `${prettyNetwork(tx.network) || ''} Data`.trim();

    case TX_TYPES.AIRTIME:
      return `${prettyNetwork(tx.network) || ''} Airtime`.trim();

    case TX_TYPES.ELECTRICITY:
      return tx.meta?.disco || 'Electricity';

    case TX_TYPES.CABLE_TV:
      return tx.meta?.provider || 'Cable TV';

    case TX_TYPES.WALLET_FUND:
      return 'Wallet funding';

    case TX_TYPES.TRANSFER:
      return 'Transfer';

    case TX_TYPES.WITHDRAWAL:
      return 'Withdrawal';

    default:
      return TX_TYPE_LABELS[tx.type] || 'Transaction';
  }
};

// ─── SUBTITLE BUILDER ──────────────────────────────────────────────────────
// Row subtitle (muted line under the title)

const buildSubtitle = (tx) => {
  switch (tx.type) {
    case TX_TYPES.DATA:
    case TX_TYPES.AIRTIME:
      return tx.phone || null;

    case TX_TYPES.ELECTRICITY:
      if (tx.meta?.meterNumber) {
        return `Meter ${maskId(tx.meta.meterNumber)}`;
      }
      return tx.meta?.meterType
        ? `${tx.meta.meterType === 'prepaid' ? 'Prepaid' : 'Postpaid'} meter`
        : 'Electricity';

    case TX_TYPES.CABLE_TV:
      if (tx.meta?.smartCardNumber) {
        return `Card ${maskId(tx.meta.smartCardNumber)}`;
      }
      return 'Cable TV';

    case TX_TYPES.WALLET_FUND:
      return tx.meta?.source || 'Bank transfer';

    case TX_TYPES.TRANSFER:
      return (
        tx.meta?.recipientName ||
        tx.meta?.recipientEmail ||
        tx.meta?.recipientPhone ||
        'Transfer'
      );

    case TX_TYPES.WITHDRAWAL:
      return tx.meta?.bankName || 'Withdrawal';

    default:
      return null;
  }
};

// ─── AMOUNT SIGNING ────────────────────────────────────────────────────────
// Credits are positive, debits are negative.
// The app only formats — never computes.

const signedAmount = (tx) => {
  const magnitude = Math.abs(Number(tx.amount) || 0);
  return CREDIT_TYPES.has(tx.type) ? magnitude : -magnitude;
};

// ─── PUBLIC: SINGLE ────────────────────────────────────────────────────────

/**
 * Convert one Transaction document into the shape the mobile app expects.
 *
 * Accepts either a Mongoose doc or a plain object (`.lean()` result).
 *
 * @param   {Object} tx  Transaction document
 * @returns {Object}     Presented transaction
 */
export const presentTransaction = (tx) => {
  if (!tx) return null;

  const id = tx._id ? String(tx._id) : tx.id || null;

  // Prefer `createdAt` (from timestamps) but fall back to `occurredAt`
  // so this works on both your current model and any future one.
  const occurredAt = tx.createdAt || tx.occurredAt || null;

  return {
    // ─── Identity ───────────────────────────────────────────────────────
    id,
    reference: tx.reference || null,

    // ─── Classification ─────────────────────────────────────────────────
    type: tx.type,
    icon: TX_TYPE_ICONS[tx.type] || 'receipt',

    // ─── Display ────────────────────────────────────────────────────────
    title: buildTitle(tx),
    subtitle: buildSubtitle(tx),

    // ─── Money ──────────────────────────────────────────────────────────
    amount: signedAmount(tx),
    currency: 'NGN',

    // ─── Status ─────────────────────────────────────────────────────────
    status: tx.status,
    statusLabel: TX_STATUS_LABELS[tx.status] || tx.status,

    // ─── Timestamps ─────────────────────────────────────────────────────
    occurredAt,
    createdAt: tx.createdAt || occurredAt,
    updatedAt: tx.updatedAt || occurredAt,
  };
};

// ─── PUBLIC: MANY ──────────────────────────────────────────────────────────

/**
 * Map an array of transactions through the presenter.
 * Always returns an array, even if the input is null/undefined.
 *
 * @param   {Object[]} list
 * @returns {Object[]}
 */
export const presentTransactions = (list) => {
  if (!Array.isArray(list)) return [];
  return list.map(presentTransaction).filter(Boolean);
};

// ─── BONUS: DETAIL PRESENTER ───────────────────────────────────────────────

/**
 * Same shape as `presentTransaction`, but also includes the fields
 * only used on the transaction detail screen (metadata, provider ref).
 *
 * @param   {Object} tx
 * @returns {Object}
 */
export const presentTransactionDetail = (tx) => {
  const base = presentTransaction(tx);
  if (!base) return null;

  return {
    ...base,
    metadata: tx.meta || {},
    providerRef: tx.providerRef || null,
    phone: tx.phone || null,
    network: tx.network || null,
    dataplan: tx.dataplan || null,
  };
};