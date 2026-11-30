// routes/bills.js
import express from 'express';
import protect from '../middleware/auth.js';
import {
  getCategories,
  getBillers,
  getProducts,
  buyBill,
} from '../controllers/billsController.js';

const router = express.Router();

router.get('/categories', protect, getCategories);
router.get('/billers', protect, getBillers);
router.get('/products', protect, getProducts);
router.post('/buy', protect, buyBill);

export default router;