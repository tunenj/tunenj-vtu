// routes/transactions.js
import express from 'express';
import protect from '../middleware/auth.js';
import {
  listTransactions,
  getTransaction,
} from '../controllers/transactionController.js';

const router = express.Router();

router.get('/', protect, listTransactions);
router.get('/:id', protect, getTransaction);

export default router;