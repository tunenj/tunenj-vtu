// controllers/billsController.js
import crypto from 'crypto';
import Wallet from '../models/Wallet.js';
import Transaction from '../models/Transaction.js';
import {
  getBillerCategories,
  listBillers,
  getBillerProducts,
  validateCustomer,
  vendBill,
} from '../services/billsPaymentService.js';

// ─── DISCOVERY ─────────────────────────────────────────────────────────────

/**
 * GET /api/bills/categories
 */
export const getCategories = async (req, res) => {
  try {
    const categories = await getBillerCategories();
    res.json({ success: true, data: categories });
  } catch (err) {
    console.error('Get categories error:', err.message);
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Could not load categories',
    });
  }
};

/**
 * GET /api/bills/billers?categoryCode=DATA
 */
export const getBillers = async (req, res) => {
  try {
    const { categoryCode } = req.query;
    const billers = await listBillers(categoryCode);
    res.json({ success: true, data: billers });
  } catch (err) {
    console.error('Get billers error:', err.message);
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Could not load billers',
    });
  }
};

/**
 * GET /api/bills/products?billerCode=MTN
 */
export const getProducts = async (req, res) => {
  try {
    const { billerCode } = req.query;
    const products = await getBillerProducts(billerCode);
    res.json({ success: true, data: products });
  } catch (err) {
    console.error('Get products error:', err.message);
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Could not load products',
    });
  }
};

// ─── VEND ──────────────────────────────────────────────────────────────────

/**
 * POST /api/bills/buy
 * Body: { categoryCode, billerCode, productCode, customerId, amount, pin? }
 *
 * Flow:
 *   1. Validate the request
 *   2. Debit the user's wallet (atomic)
 *   3. Call Monnify's validate-customer
 *   4. Call Monnify's vend
 *   5. Mark the transaction successful
 *   6. On any failure after debit → refund
 */
export const buyBill = async (req, res) => {
  const { categoryCode, billerCode, productCode, customerId, amount } = req.body;
  const userId = req.user.id;

  // ─── 1. Validate input ─────────────────────────────────────────────────
  if (!categoryCode || !billerCode || !productCode || !customerId || !amount) {
    return res.status(400).json({
      success: false,
      message: 'categoryCode, billerCode, productCode, customerId, and amount are required',
    });
  }

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ success: false, message: 'Amount must be a positive number' });
  }

  const reference = `TUN-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  // ─── 2. Debit the wallet atomically ────────────────────────────────────
  let debitedWallet;
  try {
    debitedWallet = await Wallet.debit(userId, numericAmount);
  } catch (err) {
    console.error('Wallet debit error:', err.message);
    return res.status(500).json({ success: false, message: 'Wallet debit failed' });
  }

  if (!debitedWallet) {
    return res.status(400).json({
      success: false,
      message: 'Insufficient balance or wallet locked',
    });
  }

  // ─── 3. Create a pending transaction record ───────────────────────────
  let transaction;
  try {
    transaction = await Transaction.create({
      user: userId,
      type: categoryCode === 'AIRTIME' ? 'airtime' : categoryCode.toLowerCase(),
      amount: numericAmount,
      phone: categoryCode === 'AIRTIME' || categoryCode === 'DATA' ? customerId : undefined,
      reference,
      status: 'pending',
      meta: { productCode, billerCode, customerId, categoryCode },
    });
  } catch (err) {
    // Refund — we debited but couldn't record
    await Wallet.credit(userId, numericAmount);
    console.error('Transaction create error:', err.message);
    return res.status(500).json({ success: false, message: 'Could not start transaction' });
  }

  // ─── 4. Validate with Monnify ─────────────────────────────────────────
  let validation;
  try {
    validation = await validateCustomer({ productCode, customerId });
  } catch (err) {
    await Wallet.credit(userId, numericAmount);
    transaction.status = 'failed';
    transaction.meta = { ...transaction.meta, error: err.message };
    await transaction.save();
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Customer validation failed',
    });
  }

  // ─── 5. Vend ──────────────────────────────────────────────────────────
  let vend;
  try {
    vend = await vendBill({
      productCode,
      customerId,
      amount: numericAmount,
      reference,
      validationReference: validation?.validationReference,
      emailAddress: req.user.email,
    });
  } catch (err) {
    await Wallet.credit(userId, numericAmount);
    transaction.status = 'failed';
    transaction.meta = { ...transaction.meta, error: err.message };
    await transaction.save();
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Bill payment failed',
    });
  }

  // ─── 6. Handle the vend response ──────────────────────────────────────
  const status = String(vend?.vendStatus || '').toUpperCase();

  if (status === 'SUCCESS' || status === 'SUCCESSFUL') {
    transaction.status = 'success';
    transaction.providerRef = vend.vendReference || vend.transactionReference;
    await transaction.save();

    return res.json({
      success: true,
      message: 'Purchase successful',
      transaction: {
        id: transaction._id,
        reference: transaction.reference,
        amount: transaction.amount,
        status: transaction.status,
      },
      wallet: {
        balance: debitedWallet.balance,
      },
    });
  }

  // IN_PROGRESS or FAILED — refund and let requery settle it later
  await Wallet.credit(userId, numericAmount);
  transaction.status = status === 'FAILED' ? 'failed' : 'pending';
  transaction.providerRef = vend?.vendReference || null;
  transaction.meta = { ...transaction.meta, vendStatus: status, vendResponse: vend };
  await transaction.save();

  return res.status(status === 'FAILED' ? 400 : 202).json({
    success: false,
    message:
      status === 'FAILED'
        ? 'Bill payment failed'
        : 'Bill payment is processing. We will update you shortly.',
    reference: transaction.reference,
  });
};