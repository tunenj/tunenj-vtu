// services/identityService.js
import crypto from 'crypto';

// ─── CONFIG ────────────────────────────────────────────────────────────────
const MONNIFY_BASE_URL =
  process.env.MONNIFY_BASE_URL || 'https://sandbox.monnify.com';

const MONNIFY_API_KEY = process.env.MONNIFY_API_KEY;
const MONNIFY_SECRET_KEY = process.env.MONNIFY_SECRET_KEY;
const MONNIFY_CONTRACT_CODE = process.env.MONNIFY_CONTRACT_CODE;

// When true, we skip the real Monnify call and return fake data.
// Flip to false once MONNIFY_* env vars are real.
const MOCK_MODE =
  !MONNIFY_API_KEY || !MONNIFY_SECRET_KEY || process.env.NIN_MOCK === 'true';

// ─── HASHING ───────────────────────────────────────────────────────────────
/**
 * Store only a hash of the NIN. This lets us detect duplicates
 * (unique index) without keeping the raw value.
 */
export const hashNin = (nin) =>
  crypto.createHash('sha256').update(String(nin).trim()).digest('hex');

// ─── MONNIFY AUTH ──────────────────────────────────────────────────────────
let cachedToken = null;
let tokenExpiresAt = 0;

/**
 * Get a Monnify access token, cached for 55 minutes.
 *
 * Exported so other Monnify-calling modules (billsPaymentService,
 * monnifyService, etc.) can reuse the same token instead of each
 * authenticating separately.
 *
 * @returns {Promise<string>} Bearer token for Monnify API calls
 */
export const getAccessToken = async () => {
  if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken;

  if (!MONNIFY_API_KEY || !MONNIFY_SECRET_KEY) {
    throw new Error(
      'Monnify credentials missing. Set MONNIFY_API_KEY and MONNIFY_SECRET_KEY.'
    );
  }

  const credentials = Buffer.from(
    `${MONNIFY_API_KEY}:${MONNIFY_SECRET_KEY}`
  ).toString('base64');

  const res = await fetch(`${MONNIFY_BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/json',
    },
  });

  const json = await res.json();
  if (!res.ok || !json.requestSuccessful) {
    throw new Error(json.responseMessage || 'Monnify auth failed');
  }

  cachedToken = json.responseBody.accessToken;
  // Monnify tokens last 1 hour; refresh at 55 minutes
  tokenExpiresAt = Date.now() + 55 * 60 * 1000;

  return cachedToken;
};

// ─── MOCK IMPLEMENTATION ───────────────────────────────────────────────────
const mockVerifyNin = async ({ nin, firstName, lastName }) => {
  console.log(`[MOCK] Verifying NIN ${nin} for ${firstName} ${lastName}`);

  // Simulate network latency
  await new Promise((r) => setTimeout(r, 600));

  // Fake a match — accept any 11-digit NIN starting with "1"
  if (!/^\d{11}$/.test(nin)) {
    throw new Error('NIN must be 11 digits');
  }

  // Simulate a mismatch if the NIN starts with 9
  if (nin.startsWith('9')) {
    return {
      verified: false,
      reason: 'NIN details do not match the name provided',
    };
  }

  return {
    verified: true,
    data: {
      firstName: firstName.toUpperCase(),
      lastName: lastName.toUpperCase(),
      dateOfBirth: '1990-01-15',
      gender: 'male',
      phone: '08012345678',
    },
  };
};

// ─── REAL IMPLEMENTATION ───────────────────────────────────────────────────
const realVerifyNin = async ({ nin, firstName, lastName }) => {
  const token = await getAccessToken();

  const res = await fetch(
    `${MONNIFY_BASE_URL}/api/v1/vas/nin-verification/verify-nin`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nin,
        firstName,
        lastName,
      }),
    }
  );

  const json = await res.json();

  if (!res.ok || !json.requestSuccessful) {
    // Distinguish "not found" (400) from real errors (500)
    if (res.status === 400) {
      return {
        verified: false,
        reason: json.responseMessage || 'NIN details do not match',
      };
    }
    throw new Error(json.responseMessage || 'NIN verification failed');
  }

  const body = json.responseBody || {};

  // Monnify returns matchStatus: "MATCHED" | "NOT_MATCHED"
  if (body.matchStatus && body.matchStatus !== 'MATCHED') {
    return {
      verified: false,
      reason: 'NIN details do not match the name provided',
    };
  }

  return {
    verified: true,
    data: {
      firstName: body.firstName || firstName.toUpperCase(),
      lastName: body.lastName || lastName.toUpperCase(),
      dateOfBirth: body.dateOfBirth || null,
      gender: body.gender || null,
      phone: body.phoneNumber || null,
    },
  };
};

// ─── PUBLIC ────────────────────────────────────────────────────────────────
/**
 * Verify a NIN against a name.
 * Returns { verified: boolean, reason?: string, data?: {...} }
 * Throws only on network/server errors.
 */
export const verifyNin = async ({ nin, firstName, lastName }) => {
  const cleanNin = String(nin).replace(/\D/g, '');

  if (!/^\d{11}$/.test(cleanNin)) {
    return { verified: false, reason: 'NIN must be 11 digits' };
  }

  if (MOCK_MODE) {
    return mockVerifyNin({ nin: cleanNin, firstName, lastName });
  }

  return realVerifyNin({ nin: cleanNin, firstName, lastName });
};