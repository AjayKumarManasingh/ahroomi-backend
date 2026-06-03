const express = require("express");
const router = express.Router();
const paymentController = require("../controllers/payment.controller");
const { protect } = require('../middlewares/authSql.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

router.post("/create-order", protect, paymentController.createOrder);
router.post("/verify-payment", protect, paymentController.verifyPayment);
router.post("/place-cod-order", protect, paymentController.placeCODOrder);
router.get("/all", [protect, authorizeRoles('ADMIN', 'SUPER_ADMIN', 'user')], paymentController.getAllPayments);
router.put("/:id/status", [protect, authorizeRoles('ADMIN', 'SUPER_ADMIN', 'user')], paymentController.updatePaymentStatus);

// Webhook doesn't use 'protect' because it comes from Razorpay
router.post("/webhook", paymentController.handleWebhook);

module.exports = router;