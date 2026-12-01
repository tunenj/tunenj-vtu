import express from "express";
import { handleMonnifyWebhook } from "../controllers/webhookController.js";

const router = express.Router();

// Webhook health check
router.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Webhook service is running",
        timestamp: new Date().toISOString()
    });
});

// Monnify payment notification
router.post("/monnify", handleMonnifyWebhook);

export default router;