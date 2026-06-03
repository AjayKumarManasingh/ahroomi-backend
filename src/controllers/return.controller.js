const ReturnRequestSql = require('../models/sql/ReturnRequest');
const OrderSql = require('../models/sql/Order');
const UserSql = require('../models/sql/User');
const { Op } = require('sequelize');
const emailService = require('../services/email.service');

// User: Create Return Request
exports.createReturnRequest = async (req, res) => {
    try {
        const { orderId, reason, comments } = req.body;
        const userId = req.user.id;

        // Build safe search query to avoid bigint vs string mismatch errors
        const isNumeric = !isNaN(Number(orderId));
        const whereClause = {
            [Op.or]: [
                ...(isNumeric ? [{ id: orderId }] : []),
                { order_number: orderId }
            ],
            user_id: userId
        };

        const order = await OrderSql.findOne({ where: whereClause });
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        // Create return request using the internal order ID
        const returnRequest = await ReturnRequestSql.create({
            order_id: order.id,
            user_id: userId,
            reason,
            comments
        });

        // Send confirmation email (don't wait for it to finish to respond to user)
        emailService.sendReturnRequestSubmitted(req.user.email, returnRequest, order).catch(err => {
            console.error("Failed to send return submission email:", err);
        });

        res.status(201).json({
            success: true,
            message: "Return request submitted successfully",
            data: returnRequest
        });
    } catch (error) {
        console.error("Create Return Request Error:", error);
        res.status(500).json({ success: false, message: error.message || "Failed to submit return request" });
    }
};

// User: Get my return requests
exports.getMyReturns = async (req, res) => {
    try {
        const returns = await ReturnRequestSql.findAll({
            where: { user_id: req.user.id },
            order: [['created_on', 'DESC']]
        });

        res.status(200).json({
            success: true,
            data: returns
        });
    } catch (error) {
        console.error("Get My Returns Error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch return requests" });
    }
};

// Admin: Get all return requests
exports.getAllReturnRequests = async (req, res) => {
    try {
        const returns = await ReturnRequestSql.findAll({
            order: [['created_on', 'DESC']]
        });

        res.status(200).json({
            success: true,
            data: returns
        });
    } catch (error) {
        console.error("Get All Returns Error:", error);
        res.status(500).json({ 
            success: false, 
            message: error.message || "Failed to fetch return requests",
            error: error 
        });
    }
};

// Admin: Update return request status
exports.updateReturnStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, admin_notes } = req.body;

        const returnRequest = await ReturnRequestSql.findByPk(id);
        if (!returnRequest) {
            return res.status(404).json({ success: false, message: "Return request not found" });
        }

        await returnRequest.update({ status, admin_notes });

        // Get user and order info for email
        const user = await UserSql.findByPk(returnRequest.user_id);
        const order = await OrderSql.findByPk(returnRequest.order_id);
        
        if (user && order) {
            emailService.sendReturnStatusUpdate(user.email, returnRequest, order).catch(err => {
                console.error("Failed to send return status email:", err);
            });
        }

        res.status(200).json({
            success: true,
            message: `Return request status updated to ${status}`,
            data: returnRequest
        });
    } catch (error) {
        console.error("Update Return Status Error:", error);
        res.status(500).json({ success: false, message: error.message || "Failed to update return request status" });
    }
};
