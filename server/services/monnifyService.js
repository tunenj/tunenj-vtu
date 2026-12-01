// services/monnifyService.js

import axios from 'axios';

import monnifyConfig, {
  validateMonnifyConfig,
} from '../config/monnify.js';

const monnifyApi = axios.create({
  baseURL: monnifyConfig.baseURL,
  timeout: 30000,

  headers: {
    'Content-Type': 'application/json',
  },
});

let cachedToken = null;
let tokenExpiresAt = 0;
let tokenRequest = null;

// ============================================================
// GET MONNIFY ACCESS TOKEN
// ============================================================

export const getMonnifyToken = async () => {
  validateMonnifyConfig();

  if (
    cachedToken &&
    Date.now() < tokenExpiresAt
  ) {
    return cachedToken;
  }

  if (tokenRequest) {
    return tokenRequest;
  }

  tokenRequest = (async () => {
    const credentials = Buffer.from(
      `${monnifyConfig.apiKey}:${monnifyConfig.secretKey}`
    ).toString('base64');

    const response = await monnifyApi.post(
      '/api/v1/auth/login',
      {},
      {
        headers: {
          Authorization: `Basic ${credentials}`,
        },
      }
    );

    const result = response.data;

    if (
      !result.requestSuccessful ||
      !result.responseBody?.accessToken
    ) {
      throw new Error(
        'Unable to authenticate with Monnify'
      );
    }

    cachedToken =
      result.responseBody.accessToken;

    const expiresIn = Number(
      result.responseBody.expiresIn || 3600
    );

    tokenExpiresAt =
      Date.now() +
      Math.max(0, expiresIn - 60) * 1000;

    return cachedToken;
  })();

  try {
    return await tokenRequest;
  } finally {
    tokenRequest = null;
  }
};

// ============================================================
// INITIALIZE PAYMENT
// ============================================================

export const initializeMonnifyPayment = async ({
  amount,
  customerName,
  customerEmail,
  paymentReference,
}) => {
  validateMonnifyConfig();

  if (
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    throw new Error('Invalid payment amount');
  }

  if (
    !customerEmail ||
    !paymentReference
  ) {
    throw new Error(
      'Missing payment details'
    );
  }

  const accessToken =
    await getMonnifyToken();

  const payload = {
    amount,

    customerName,

    customerEmail,

    paymentReference,

    paymentDescription: 'Tunenj Wallet Funding',

    currencyCode: 'NGN',

    contractCode:
      monnifyConfig.contractCode,

    redirectUrl:
      monnifyConfig.redirectUrl,

    paymentMethods: [
      'ACCOUNT_TRANSFER',
      'CARD',
    ],
  };

  const response = await monnifyApi.post(
    '/api/v1/merchant/transactions/init-transaction',
    payload,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const result = response.data;

  if (
    !result.requestSuccessful ||
    !result.responseBody?.checkoutUrl ||
    !result.responseBody?.transactionReference
  ) {
    throw new Error(
      'Unable to initialize Monnify payment'
    );
  }

  return {
    paymentReference:
      result.responseBody.paymentReference,

    transactionReference:
      result.responseBody.transactionReference,

    checkoutUrl:
      result.responseBody.checkoutUrl,
  };
};

// ============================================================
// VERIFY PAYMENT
// ============================================================

export const verifyMonnifyPayment = async (
  paymentReference
) => {
  if (!paymentReference) {
    throw new Error(
      'Payment reference is required'
    );
  }

  const accessToken =
    await getMonnifyToken();

  const response = await monnifyApi.get(
    '/api/v2/merchant/transactions/query',
    {
      params: {
        paymentReference,
      },

      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const result = response.data;

  if (
    !result.requestSuccessful ||
    !result.responseBody
  ) {
    throw new Error(
      'Unable to verify Monnify payment'
    );
  }

  return result.responseBody;
};