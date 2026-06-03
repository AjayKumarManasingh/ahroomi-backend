const Razorpay = require('razorpay');
const crypto = require('crypto');
const OrderSql = require('../models/sql/Order');
const PaymentSql = require('../models/sql/Payment');
const PaymentLogSql = require('../models/sql/PaymentLog');
const redis = require('../utils/redis.util');
const emailService = require('../services/email.service');
const UserSql = require('../models/sql/User');

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY,
    key_secret: process.env.RAZORPAY_SECRET
});

// 1. Create Order (Speed Optimized with Redis)
exports.createOrder = async (req, res) => {
    try {
        const { amount, currency = 'INR' } = req.body;
        const userId = req.user ? req.user.id : null;

        const options = {
            amount: Math.round(amount * 100), // amount in paisa
            currency,
            receipt: `order_rcpt_${Date.now()}`
        };

        const rzpOrder = await razorpay.orders.create(options);

        // Store in PostgreSQL (Permanent)
        const dbOrder = await OrderSql.create({
            user_id: userId,
            order_number: rzpOrder.id,
            total_amount: amount,
            payment_status: 'pending',
            order_status: 'created',
            created_by: userId
        });

        // Cache in Redis (For super-fast verification later)
        const cacheKey = `pay_intent:${rzpOrder.id}`;
        await redis.set(cacheKey, { internalOrderId: dbOrder.id, amount, userId }, 3600); // 1 hour expiry

        // Log the event with Order ID
        await PaymentLogSql.create({
            order_id: dbOrder.id,
            event_type: 'ORDER_CREATED',
            status: 'success',
            raw_response: rzpOrder,
            ip_address: req.ip,
            created_by: userId
        });

        res.status(200).json({
            outcome: true,
            success: true,
            message: "Order created successfully",
            data: { 
                ...rzpOrder, 
                id: rzpOrder.id, 
                internalOrderId: dbOrder.id 
            }
        });
    } catch (error) {
        console.error('Create Order Error:', error);
        res.status(500).json({ 
            outcome: false, 
            success: false, 
            message: "Error creating order: " + error.message 
        });
    }
};

// 2. Verify Payment (Fastest Speed using Redis lookup)
exports.verifyPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        const userId = req.user ? req.user.id : null;

        // Verify Signature
        const body = razorpay_order_id + "|" + razorpay_payment_id;
        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_SECRET)
            .update(body.toString())
            .digest("hex");

        if (expectedSignature !== razorpay_signature) {
            return res.status(400).json({ 
                outcome: false, 
                success: false, 
                message: "Invalid signature" 
            });
        }

        // Get info from Redis (Super Fast)
        const cacheData = await redis.get(`pay_intent:${razorpay_order_id}`);
        const internalOrderId = cacheData ? cacheData.internalOrderId : null;

        // Update DB
        if (internalOrderId) {
            // Check if already paid (to avoid duplicate entries)
            const existingPayment = await PaymentSql.findOne({ where: { transaction_id: razorpay_payment_id } });
            
            if (!existingPayment) {
                await OrderSql.update(
                    { payment_status: 'paid', order_status: 'confirmed', confirmed_on: new Date() },
                    { where: { id: internalOrderId } }
                );

                const newPayment = await PaymentSql.create({
                    order_id: internalOrderId,
                    payment_gateway: 'Razorpay',
                    transaction_id: razorpay_payment_id,
                    payment_amount: cacheData ? cacheData.amount : 0,
                    payment_status: 'success',
                    paid_on: new Date(),
                    payment_mode: 'online',
                    created_by: userId
                });

                // Send Confirmation Email
                const user = await UserSql.findByPk(userId);
                if (user && user.email) {
                    const orderObj = await OrderSql.findByPk(internalOrderId);
                    emailService.sendOrderConfirmation(user.email, orderObj, []); // Pass items if available
                }

                await PaymentLogSql.create({
                    payment_id: newPayment.id,
                    order_id: internalOrderId,
                    event_type: 'PAYMENT_VERIFIED',
                    status: 'success',
                    raw_response: req.body,
                    created_by: userId
                });

                // Clear cache
                await redis.del(`pay_intent:${razorpay_order_id}`);
            }
        }

        res.status(200).json({ 
            outcome: true, 
            success: true, 
            message: "Payment verified successfully" 
        });
    } catch (error) {
        console.error('Verify Payment Error:', error);
        res.status(500).json({ 
            outcome: false, 
            success: false, 
            message: "Error verifying payment: " + error.message 
        });
    }
};

// 3. Place COD Order
exports.placeCODOrder = async (req, res) => {
    try {
        const { amount, items, addressId } = req.body;
        const userId = req.user ? req.user.id : null;

        const orderNumber = `ORD_COD_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

        // 1. Create in PostgreSQL
        const dbOrder = await OrderSql.create({
            user_id: userId,
            address_id: addressId,
            order_number: orderNumber,
            total_amount: amount,
            payment_status: 'pending',
            order_status: 'placed', // COD starts as 'placed', Admin will confirm
            created_by: userId
        });

        // 2. Create Payment Record
        const payment = await PaymentSql.create({
            order_id: dbOrder.id,
            payment_gateway: 'COD',
            transaction_id: `TXN_COD_${dbOrder.id}`,
            payment_amount: amount,
            payment_status: 'pending', // Will be updated to paid on delivery
            payment_mode: 'cod',
            created_by: userId
        });

        // 3. Log
        await PaymentLogSql.create({
            order_id: dbOrder.id,
            payment_id: payment.id,
            event_type: 'ORDER_PLACED_COD',
            status: 'success',
            raw_response: { orderNumber },
            ip_address: req.ip,
            created_by: userId
        });

        // Send Confirmation Email
        const user = await UserSql.findByPk(userId);
        if (user && user.email) {
            emailService.sendOrderConfirmation(user.email, dbOrder, items || []);
        }

        res.status(200).json({
            success: true,
            message: "COD Order placed successfully",
            data: { orderId: dbOrder.id, orderNumber }
        });
    } catch (error) {
        console.error('COD Order Error:', error);
        res.status(500).json({ 
            success: false, 
            message: "Error placing COD order: " + error.message 
        });
    }
};

// 4. Webhook Handler (For 100% Reliability)
exports.handleWebhook = async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers["x-razorpay-signature"];

    const shasum = crypto.createHmac("sha256", secret);
    shasum.update(JSON.stringify(req.body));
    const digest = shasum.digest("hex");

    if (digest === signature) {
        const event = req.body.event;
        const payload = req.body.payload.payment.entity;

        if (event === 'payment.captured') {
            const rzpOrderId = payload.order_id;
            
            // Background update to ensure status is 'paid'
            const order = await OrderSql.findOne({ where: { order_number: rzpOrderId } });
            if (order && order.payment_status !== 'paid') {
                await order.update({ payment_status: 'paid', order_status: 'confirmed' });
                
                const [newPayment] = await PaymentSql.findOrCreate({
                    where: { transaction_id: payload.id },
                    defaults: {
                        order_id: order.id,
                        payment_gateway: 'Razorpay',
                        transaction_id: payload.id,
                        payment_amount: payload.amount / 100,
                        payment_status: 'success',
                        paid_on: new Date()
                    }
                });

                // Log Webhook event linked to both Order and Payment
                await PaymentLogSql.create({
                    payment_id: newPayment.id,
                    order_id: order.id,
                    event_type: `WEBHOOK_${event}`,
                    status: 'success',
                    raw_response: req.body
                });
            }
        } else {
            // Log other webhook events too
            await PaymentLogSql.create({
                event_type: `WEBHOOK_${event}`,
                status: 'info',
                raw_response: req.body
            });
        }

        res.json({ outcome: true, status: 'ok' });
    } else {
        res.status(400).send('Invalid signature');
    }
};

// Admin: Get all transactions
exports.getAllPayments = async (req, res) => {
    try {
        const payments = await PaymentSql.findAll({
            order: [['created_on', 'DESC']]
        });

        res.status(200).json({
            outcome: true,
            success: true,
            data: payments
        });
    } catch (error) {
        console.error("Get All Payments Error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch transactions" });
    }
};

// Admin: Update payment status
exports.updatePaymentStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const payment = await PaymentSql.findByPk(id);
        if (!payment) {
            return res.status(404).json({ success: false, message: "Payment not found" });
        }

        const isPaid = status.toLowerCase() === 'paid' || status.toLowerCase() === 'success';
        
        await payment.update({ 
            payment_status: status,
            paid_on: isPaid ? new Date() : payment.paid_on 
        });

        res.status(200).json({
            outcome: true,
            success: true,
            message: "Payment status updated successfully"
        });
    } catch (error) {
        console.error("Update Payment Status Error:", error);
        res.status(500).json({ success: false, message: "Failed to update status" });
    }
};
