// routes/dashboard.js
import express from 'express';
import protect from '../middleware/auth.js';
import { getDashboard } from '../controllers/dashboardController.js';

const router = express.Router();

/**
 * @route   GET /api/dashboard
 * @desc    Aggregated home-screen payload
 * @access  Private
 */
router.get('/', protect, getDashboard);

export default router;