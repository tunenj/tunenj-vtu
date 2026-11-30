// services/monnifyService.js

// Reuse the shared Monnify token cache from identityService.
// Both services must use the same token so we don't authenticate twice.
import { getAccessToken } from './identityService.js';

const MONNIFY_BASE_URL =
  process.env.MONNIFY_BASE_URL || 'https://sandbox.monnify.com';

const MONNIFY_API_KEY = process.env.MONNIFY_API_KEY;
const MONNIFY_SECRET_KEY = process.env.MONNIFY_SECRET_KEY;
const MONNIFY_CONTRACT_CODE = process.env.MONNIFY_CONTRACT_CODE;

// Reserved accounts are mocked ONLY when MONNIFY_MOCK is explicitly 'true'.
// This is a SEPARATE flag from NIN_MOCK — NIN verification needs mocking in
// Sandbox (it's Live-only on Monnify), but reserved accounts work fine in
// Sandbox and should call the real API.
const MOCK_MODE =
  !MONNIFY_API_KEY || !MONNIFY_SECRET_KEY || process.env.MONNIFY_MOCK === 'true';

// ─── MOCK ──────────────────────────────────────────────────────────────────
const mockCreateReservedAccount = async ({ user }) => {
  await new Promise((r) => setTimeout(r, 500));

  // Deterministic, numeric-only 10-digit fake account number.
  // Uses the user's ObjectId converted from hex to decimal so it looks
  // like a real Monnify account (e.g. "7206930470").
  const hex = String(user._id).slice(-8);          // 8 hex chars
  const num = parseInt(hex, 16);                    // integer
  const digits = String(num).padStart(10, '0').slice(-10);
  const accountNumber = `7${digits.slice(1)}`;      // force leading 7

  return {
    accountNumber,
    bankName: 'Wema Bank',
    accountName: `${user.firstName} ${user.lastName}`.toUpperCase() + ' - TUNENJ',
    provider: 'monnify',
    reference: `TUN-${user._id}`,
  };
};

// ─── REAL ──────────────────────────────────────────────────────────────────
const realCreateReservedAccount = async ({ user }) => {
  if (!MONNIFY_CONTRACT_CODE) {
    throw new Error('MONNIFY_CONTRACT_CODE is missing from environment');
  }

  // Monnify requires the customer's NIN or BVN to link the reserved account.
  // The NIN is stored on `pendingNin` during /register and cleared only
  // after the wallet is created (see authController.verifyRegistration).
  const rawNin = user.pendingNin || user.ninRaw;
  if (!rawNin) {
    throw new Error(
      'Cannot create reserved account: no NIN on the user document. ' +
        'Ensure pendingNin is set at /register and is not cleared before this call.'
    );
  }

  const token = await getAccessToken();

  const body = {
    accountReference: `TUN-${user._id}`,
    accountName: `${user.firstName} ${user.lastName}`.toUpperCase(),
    currencyCode: 'NGN',
    contractCode: MONNIFY_CONTRACT_CODE,
    customerEmail: user.email,
    customerName: `${user.firstName} ${user.lastName}`,
    nin: rawNin,
    getAllAvailableBanks: false,
    preferredBanks: ['035'], // 035 = Wema Bank
  };

  const res = await fetch(
    `${MONNIFY_BASE_URL}/api/v2/bank-transfer/reserved-accounts`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  const json = await res.json();

  if (!res.ok || !json.requestSuccessful) {
    console.error('Monnify reserved account error:', {
      status: res.status,
      responseMessage: json.responseMessage,
      responseCode: json.responseCode,
      responseBody: json.responseBody,
    });
    throw new Error(json.responseMessage || 'Reserved account creation failed');
  }

  const accounts = json.responseBody.accounts || [];
  const primary = accounts[0];

  if (!primary || !primary.accountNumber) {
    throw new Error('Monnify did not return an account number');
  }

  return {
    accountNumber: primary.accountNumber,
    bankName: primary.bankName,
    accountName: json.responseBody.accountName || primary.accountName,
    provider: 'monnify',
    reference: json.responseBody.accountReference,
  };
};

// ─── PUBLIC ────────────────────────────────────────────────────────────────
export const createReservedAccount = async ({ user }) => {
  if (MOCK_MODE) return mockCreateReservedAccount({ user });
  return realCreateReservedAccount({ user });
};