// config/monnify.js

const monnifyConfig = {
  baseURL:
    process.env.MONNIFY_BASE_URL ||
    'https://sandbox.monnify.com',

  apiKey: process.env.MONNIFY_API_KEY,

  secretKey: process.env.MONNIFY_SECRET_KEY,

  contractCode: process.env.MONNIFY_CONTRACT_CODE,

  redirectUrl: process.env.MONNIFY_REDIRECT_URL,

  currency: 'NGN',
};

export const validateMonnifyConfig = () => {
  const required = [
    'apiKey',
    'secretKey',
    'contractCode',
    'redirectUrl',
  ];

  for (const key of required) {
    if (!monnifyConfig[key]) {
      throw new Error(
        `Missing Monnify configuration: ${key}`
      );
    }
  }

  const allowedURLs = [
    'https://sandbox.monnify.com',
    'https://api.monnify.com',
  ];

  if (!allowedURLs.includes(monnifyConfig.baseURL)) {
    throw new Error('Invalid Monnify base URL');
  }
};

export default monnifyConfig;