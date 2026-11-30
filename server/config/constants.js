// config/constants.js

export const NETWORKS = {
  MTN:      { id: 'mtn',     vtpassId: 'mtn-data',      name: 'MTN' },
  AIRTEL:   { id: 'airtel',  vtpassId: 'airtel-data',   name: 'Airtel' },
  GLO:      { id: 'glo',     vtpassId: 'glo-data',      name: 'Glo' },
  ETISALAT: { id: '9mobile', vtpassId: 'etisalat-data', name: '9mobile' },
  SMILE:    { id: 'smile',   vtpassId: 'smile-direct',  name: 'Smile' },
};

export const TX_STATUS = {
  PENDING: 'pending',
  SUCCESS: 'success',
  FAILED:  'failed',
};

export const TX_TYPES = {
  AIRTIME:     'airtime',
  DATA:        'data',
  WALLET_FUND: 'wallet_fund',
  ELECTRICITY: 'electricity',   // ← new
  CABLE_TV:    'cable_tv',      // ← new
  TRANSFER:    'transfer',      // ← new (for future use)
  WITHDRAWAL:  'withdrawal',    // ← new (for future use)
};

// ─── DISPLAY MAPS (server → UI) ──────────────────────────────────────────
// Kept separate so the storage enum and the UI copy can drift independently.

export const TX_TYPE_LABELS = {
  [TX_TYPES.AIRTIME]:     'Airtime',
  [TX_TYPES.DATA]:        'Data',
  [TX_TYPES.WALLET_FUND]: 'Wallet funding',
  [TX_TYPES.ELECTRICITY]: 'Electricity',
  [TX_TYPES.CABLE_TV]:    'Cable TV',
  [TX_TYPES.TRANSFER]:    'Transfer',
  [TX_TYPES.WITHDRAWAL]:  'Withdrawal',
};

export const TX_STATUS_LABELS = {
  [TX_STATUS.PENDING]: 'Pending',
  [TX_STATUS.SUCCESS]: 'Successful',
  [TX_STATUS.FAILED]:  'Failed',
};

// Icon name strings the app maps to its own icon component.
export const TX_TYPE_ICONS = {
  [TX_TYPES.AIRTIME]:     'call',
  [TX_TYPES.DATA]:        'cellular',
  [TX_TYPES.WALLET_FUND]: 'wallet',
  [TX_TYPES.ELECTRICITY]: 'flash',
  [TX_TYPES.CABLE_TV]:    'tv',
  [TX_TYPES.TRANSFER]:    'swap',
  [TX_TYPES.WITHDRAWAL]:  'cash',
};