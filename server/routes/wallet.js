import express from "express";

import protect from "../middleware/auth.js";

import {
  getWallet,
  getBalance,
  fundWallet,
  getWalletTransactions,
  verifyFunding,
} from "../controllers/walletController.js";

const router = express.Router();

// All wallet endpoints require authentication

router.use(protect);

router.get("/", getWallet);

router.get("/balance", getBalance);

router.post("/fund", fundWallet);

router.get(
  "/transactions",
  getWalletTransactions
);

router.get(
  "/verify/:reference",
  verifyFunding
);

export default router;