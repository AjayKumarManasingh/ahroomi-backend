const express = require('express');
const router = express.Router();
const orderController = require('../controllers/order.controller');
const { protect: authenticate } = require('../middlewares/authSql.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

// User Routes
router.get('/my-orders', authenticate, orderController.getMyOrders);

// Admin Routes
router.get('/all', [authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN', 'user')], orderController.getAllOrders);
router.put('/:id/status', [authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN', 'user')], orderController.updateOrderStatus);

// Generic ID Route (Must be last)
router.get('/:id', authenticate, orderController.getOrderById);

module.exports = router;
