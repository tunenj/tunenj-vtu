// routes/notifications.js
import express from 'express';
import protect from '../middleware/auth.js';
import {
  listNotifications,
  markRead,
  markAllRead,
} from '../controllers/notificationController.js';

const router = express.Router();

router.get('/', protect, listNotifications);
router.post('/:id/read', protect, markRead);
router.post('/read-all', protect, markAllRead);

export default router;