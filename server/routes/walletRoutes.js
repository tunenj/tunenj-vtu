import express from "express";

import {
  getWallet,
  getBalance,
  fundWallet,
  getWalletTransactions,
  verifyFunding,
} from "../controllers/walletController.js";

import { protect } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Protect all wallet endpoints
router.use(protect);

// Get customer wallet
router.get("/", getWallet);

// Get wallet balance
router.get("/balance", getBalance);

// Initialize wallet funding request
router.post("/fund", fundWallet);

// Get wallet transaction history
router.get("/transactions", getWalletTransactions);

// Get funding transaction status
router.get("/verify/:reference", verifyFunding);

export default router;