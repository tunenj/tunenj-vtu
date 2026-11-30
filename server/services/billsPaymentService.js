// services/billsPaymentService.js
import crypto from 'crypto';

const BASE = process.env.MONNIFY_BASE_URL || 'https://sandbox.monnify.com';

// Reuse the token helper from identityService
import { getAccessToken } from './identityService.js';

// ─── HELPERS ───────────────────────────────────────────────────────────────

/**
 * Central request wrapper. Adds the Bearer token and handles the
 * Monnify response envelope ({ requestSuccessful, responseMessage, responseBody }).
 */
const request = async (method, path, { query, body } = {}) => {
  const token = await getAccessToken();

  const url = new URL(`${BASE}${path}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, v);
    }
  }

  const res = await fetch(url.toString(), {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();

  if (!res.ok || !json.requestSuccessful) {
    const err = new Error(json.responseMessage || 'Monnify request failed');
    err.statusCode = res.status;
    err.responseCode = json.responseCode;
    err.responseBody = json.responseBody;
    throw err;
  }

  return json.responseBody;
};

// ─── STEP 1: CATEGORIES ────────────────────────────────────────────────────

/**
 * Fetch all bill categories (AIRTIME, DATA, CABLE_TV, ELECTRICITY, etc.)
 * @returns {Promise<Array>} Array of { categoryCode, categoryName }
 */
export const getBillerCategories = async () => {
  return request('GET', '/api/v1/bills-payment/categories');
};

// ─── STEP 2: BILLERS ───────────────────────────────────────────────────────

/**
 * Fetch billers under a category.
 * @param {string} categoryCode - e.g. 'AIRTIME', 'DATA', 'CABLE_TV'
 * @returns {Promise<Array>} Array of { billerCode, billerName }
 */
export const listBillers = async (categoryCode) => {
  if (!categoryCode) throw new Error('categoryCode is required');
  return request('GET', '/api/v1/bills-payment/billers', {
    query: { categoryCode },
  });
};

// ─── STEP 3: PRODUCTS ──────────────────────────────────────────────────────

/**
 * Fetch products/plans for a specific biller.
 * @param {string} billerCode - e.g. 'MTN', 'DSTV'
 * @returns {Promise<Array>} Array of { productCode, productName, amount, ... }
 */
export const getBillerProducts = async (billerCode) => {
  if (!billerCode) throw new Error('billerCode is required');
  return request('GET', '/api/v1/bills-payment/billers/products', {
    query: { billerCode },
  });
};

// ─── STEP 4: VALIDATE CUSTOMER ─────────────────────────────────────────────

/**
 * Validate a customer before vending. REQUIRED by Monnify.
 *
 * @param {Object} params
 * @param {string} params.productCode - From step 3
 * @param {string} params.customerId   - Phone, meter, or smart card number
 * @returns {Promise<Object>} { vendInstruction: { requireValidationRef, validationReference } }
 */
export const validateCustomer = async ({ productCode, customerId }) => {
  if (!productCode || !customerId) {
    throw new Error('productCode and customerId are required');
  }
  return request('POST', '/api/v1/bills-payment/validate-customer', {
    body: { productCode, customerId },
  });
};

// ─── STEP 5: VEND BILL ─────────────────────────────────────────────────────

/**
 * Execute the bill payment. This is where Monnify debits your merchant
 * wallet for the full amount and instantly credits your commission.
 *
 * @param {Object} params
 * @param {string} params.productCode
 * @param {string} params.customerId
 * @param {number} params.amount
 * @param {string} params.reference - Your unique transaction reference
 * @param {string} [params.validationReference] - Only if step 4 returned requireValidationRef: true
 * @param {string} [params.emailAddress] - Customer's email (recommended)
 * @returns {Promise<Object>} { transactionReference, vendReference, vendStatus }
 */
export const vendBill = async ({
  productCode,
  customerId,
  amount,
  reference,
  validationReference,
  emailAddress,
}) => {
  if (!productCode || !customerId || !amount || !reference) {
    throw new Error('productCode, customerId, amount, and reference are required');
  }

  const body = {
    productCode,
    customerId,
    amount,
    reference,
  };

  if (validationReference) body.validationReference = validationReference;
  if (emailAddress) body.emailAddress = emailAddress;

  return request('POST', '/api/v1/bills-payment/vend', { body });
};

// ─── STEP 6: REQUERY (optional) ────────────────────────────────────────────

/**
 * Check the status of a vend that returned IN_PROGRESS or was inconclusive.
 * This does NOT re-charge or re-initiate payment.
 *
 * @param {string} reference - The same reference you sent to vendBill
 * @returns {Promise<Object>} { transactionReference, vendReference, vendStatus }
 */
export const requeryBillPayment = async (reference) => {
  if (!reference) throw new Error('reference is required');
  return request('GET', '/api/v1/bills-payment/requery', {
    query: { reference },
  });
};

// ─── UTILITY: Generate a unique reference ──────────────────────────────────

/**
 * Generate a unique vend reference. Use this before calling vendBill.
 * Monnify requires the reference to be unique per transaction.
 */
export const generateVendReference = () => {
  return `TUN-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
};