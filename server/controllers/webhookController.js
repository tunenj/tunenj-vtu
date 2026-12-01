// controllers/webhookController.js

import crypto from 'crypto';

import Transaction from '../models/Transaction.js';

import monnifyConfig from '../config/monnify.js';

import {
  verifyMonnifyPayment,
} from '../services/monnifyService.js';

import {
  creditWallet,
} from '../services/walletService.js';

import { toKobo } from '../utils/money.js';

// ============================================================
// VALIDATE MONNIFY WEBHOOK SIGNATURE
// ============================================================

const validateMonnifySignature = (req) => {
  const signature = req.headers['monnify-signature'];

  const isSandbox =
    monnifyConfig.baseURL ===
    'https://sandbox.monnify.com';

  // Allow unsigned notifications only when explicitly
  // enabled in a non-production sandbox environment.

  if (!signature) {
    return (
      isSandbox &&
      process.env.NODE_ENV !== 'production' &&
      process.env.MONNIFY_ALLOW_UNSIGNED_SANDBOX === 'true'
    );
  }

  const secretKey = monnifyConfig.secretKey;

  if (!secretKey || !Buffer.isBuffer(req.rawBody)) {
    return false;
  }

  if (
    typeof signature !== 'string' ||
    !/^[a-fA-F0-9]{128}$/.test(signature)
  ) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha512', secretKey)
    .update(req.rawBody)
    .digest();

  const receivedSignature = Buffer.from(
    signature,
    'hex'
  );

  return crypto.timingSafeEqual(
    expectedSignature,
    receivedSignature
  );
};

// ============================================================
// HANDLE MONNIFY WEBHOOK
// ============================================================

export const handleMonnifyWebhook = async (
  req,
  res
) => {
  try {
    // --------------------------------------------------------
    // Verify webhook authenticity
    // --------------------------------------------------------

    if (!validateMonnifySignature(req)) {
      console.warn(
        'Monnify webhook: invalid signature'
      );

      return res.status(401).json({
        success: false,
        message: 'Invalid webhook signature',
      });
    }

    const { eventType, eventData } = req.body || {};

    // --------------------------------------------------------
    // Handle successful payment notifications only
    // --------------------------------------------------------

    if (eventType !== 'SUCCESSFUL_TRANSACTION') {
      return res.status(200).json({
        success: true,
        message: 'Event acknowledged',
      });
    }

    if (!eventData) {
      return res.status(400).json({
        success: false,
        message: 'Missing event data',
      });
    }

    const {
      paymentReference,
      transactionReference,
    } = eventData;

    if (
      typeof paymentReference !== 'string' ||
      typeof transactionReference !== 'string' ||
      !paymentReference.trim() ||
      !transactionReference.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid transaction references',
      });
    }

    // --------------------------------------------------------
    // Find the existing wallet funding transaction
    // --------------------------------------------------------

    const transaction = await Transaction.findOne({
      reference: paymentReference,
      type: 'wallet-funding',
      direction: 'credit',
      provider: 'monnify',
    });

    if (!transaction) {
      return res.status(200).json({
        success: true,
        message: 'Transaction not applicable',
      });
    }

    // --------------------------------------------------------
    // Prevent duplicate wallet crediting
    // --------------------------------------------------------

    if (transaction.status === 'successful') {
      if (
        transaction.providerReference !==
        transactionReference
      ) {
        return res.status(409).json({
          success: false,
          message: 'Transaction reference mismatch',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Transaction already processed',
      });
    }

    if (transaction.status !== 'pending') {
      console.warn(
        'Monnify payment requires reconciliation:',
        paymentReference
      );

      return res.status(409).json({
        success: false,
        message: 'Transaction requires reconciliation',
      });
    }

    // --------------------------------------------------------
    // Verify payment directly with Monnify
    // --------------------------------------------------------

    const verifiedPayment =
      await verifyMonnifyPayment(
        paymentReference
      );

    if (!verifiedPayment) {
      return res.status(503).json({
        success: false,
        message: 'Unable to verify payment',
      });
    }

    // --------------------------------------------------------
    // Validate payment status
    // --------------------------------------------------------

    if (verifiedPayment.paymentStatus !== 'PAID') {
      return res.status(409).json({
        success: false,
        message: 'Payment has not been confirmed',
      });
    }

    // --------------------------------------------------------
    // Validate transaction references
    // --------------------------------------------------------

    if (
      verifiedPayment.paymentReference !==
      transaction.reference
    ) {
      return res.status(409).json({
        success: false,
        message: 'Payment reference mismatch',
      });
    }

    if (
      verifiedPayment.transactionReference !==
      transactionReference
    ) {
      return res.status(409).json({
        success: false,
        message: 'Provider reference mismatch',
      });
    }

    if (
      transaction.providerReference &&
      transaction.providerReference !==
        verifiedPayment.transactionReference
    ) {
      return res.status(409).json({
        success: false,
        message: 'Stored provider reference mismatch',
      });
    }

    // --------------------------------------------------------
    // Validate currency
    // --------------------------------------------------------

    const currency =
      verifiedPayment.currencyCode ||
      verifiedPayment.currency;

    if (
      currency !== 'NGN' ||
      currency !== transaction.currency
    ) {
      return res.status(409).json({
        success: false,
        message: 'Invalid payment currency',
      });
    }

    // --------------------------------------------------------
    // Convert verified amount from naira to kobo
    // --------------------------------------------------------

    const verifiedAmount = toKobo(
      verifiedPayment.amountPaid
    );

    // --------------------------------------------------------
    // Validate payment amount
    // --------------------------------------------------------

    if (verifiedAmount !== transaction.amount) {
      console.warn(
        'Monnify payment amount mismatch:',
        paymentReference
      );

      return res.status(409).json({
        success: false,
        message: 'Payment amount mismatch',
      });
    }

    // --------------------------------------------------------
    // CREDIT CUSTOMER WALLET
    // --------------------------------------------------------

    await creditWallet({
      reference: transaction.reference,

      verifiedAmount,

      providerReference:
        verifiedPayment.transactionReference,
    });

    console.info(
      'Monnify wallet funding successful:',
      paymentReference
    );

    // --------------------------------------------------------
    // Acknowledge successful webhook processing
    // --------------------------------------------------------

    return res.status(200).json({
      success: true,
      message: 'Payment processed successfully',
    });

  } catch (error) {
    console.error(
      'Monnify webhook processing failed:',
      error.name,
      error.response?.status || ''
    );

    return res.status(500).json({
      success: false,
      message: 'Unable to process payment notification',
    });
  }
};