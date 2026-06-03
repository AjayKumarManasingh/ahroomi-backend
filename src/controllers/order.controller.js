const OrderSql = require('../models/sql/Order');
const UserSql = require('../models/sql/User');
const PaymentSql = require('../models/sql/Payment');
const emailService = require('../services/email.service');
const { Op } = require('sequelize');

// Get all orders (Admin)
exports.getAllOrders = async (req, res) => {
    try {
        const { page = 1, limit = 10, status } = req.query;
        const offset = (page - 1) * limit;

        const whereClause = {};
        if (status) {
            whereClause.order_status = status;
        }

        const { count, rows } = await OrderSql.findAndCountAll({
            where: whereClause,
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [['created_on', 'DESC']]
        });

        res.status(200).json({
            success: true,
            data: rows,
            pagination: {
                total: count,
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(count / limit)
            }
        });
    } catch (error) {
        console.error("Get All Orders Error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch orders" });
    }
};

// Get my orders (User)
exports.getMyOrders = async (req, res) => {
    try {
        const userId = req.user.id;
        const orders = await OrderSql.findAll({
            where: { user_id: userId },
            order: [['created_on', 'DESC']]
        });

        res.status(200).json({
            success: true,
            data: orders
        });
    } catch (error) {
        console.error("Get My Orders Error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch your orders" });
    }
};

// Get order details
exports.getOrderById = async (req, res) => {
    try {
        const { id } = req.params;
        const order = await OrderSql.findByPk(id);

        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        // Fetch payment method
        const payment = await PaymentSql.findOne({ where: { order_id: id } });
        
        const orderData = order.get({ plain: true });
        orderData.payment_method = payment ? 'Online' : 'Cash on Delivery';

        res.status(200).json({
            success: true,
            data: orderData
        });
    } catch (error) {
        console.error("Get Order Error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch order details" });
    }
};

// Update Order Status (Admin)
exports.updateOrderStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body; 

        const order = await OrderSql.findByPk(id);
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        const updateData = { order_status: status };

        if (status === 'confirmed' || status === 'accepted') updateData.confirmed_on = new Date();
        if (status === 'shipped' || status === 'on_the_way') updateData.shipped_on = new Date();
        if (status === 'delivered') updateData.delivered_on = new Date();
        if (status === 'cancelled') updateData.cancelled_on = new Date();

        await order.update(updateData);

        const user = await UserSql.findByPk(order.user_id);
        if (user && user.email) {
            emailService.sendOrderStatus(user.email, order);
        }

        res.status(200).json({
            success: true,
            message: `Order status updated to ${status}`,
            data: order
        });

    } catch (error) {
        console.error("Update Status Error:", error);
        res.status(500).json({ success: false, message: "Failed to update status" });
    }
};
