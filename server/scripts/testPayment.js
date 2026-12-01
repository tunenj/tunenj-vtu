import "dotenv/config";
import {
    verifyMonnifyPayment
} from "../services/monnifyService.js";

const reference = process.argv[2];

async function testPayment() {
    try {
        if (!reference) {
            throw new Error("Payment reference is required");
        }

        console.log("Connecting to Monnify...");
        console.log("Verifying payment...");
        console.log("Reference:", reference);

        const payment = await verifyMonnifyPayment(reference);

        if (!payment) {
            throw new Error("No payment information returned");
        }

        console.log("\nPayment verification response:");

        console.log({
            paymentReference: payment.paymentReference,
            transactionReference: payment.transactionReference,
            paymentStatus: payment.paymentStatus,
            amountPaid: payment.amountPaid,
            currencyCode: payment.currencyCode,
            totalPayable: payment.totalPayable
        });

        if (payment.paymentStatus === "PAID") {
            console.log("\nPayment confirmed successfully");
        } else {
            console.log("\nPayment has not been confirmed");
            console.log("Current status:", payment.paymentStatus);
        }

    } catch (error) {
        console.error(
            "\nVerification failed:",
            error.response?.data?.responseMessage ||
            error.message
        );

        process.exitCode = 1;
    }
}

testPayment();