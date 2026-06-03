const express = require('express');
const router = express.Router();
const stockController = require('../controllers/stock.controller');
const protect = require('../middlewares/auth.middleware');
const upload = require('../middlewares/upload.middleware');

// Role authorization middleware
const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'ADMIN' && req.user.role !== 'SUPER_ADMIN') {
        return res.status(403).json({ outcome: false, message: 'Access denied. Admin privileges required.' });
    }
    next();
};

const requireSuperAdmin = (req, res, next) => {
    if (req.user.role !== 'SUPER_ADMIN') {
        return res.status(403).json({ outcome: false, message: 'Access denied. Super Admin privileges required.' });
    }
    next();
};

// All routes require authentication
router.use(protect);

// ==========================================
// STOCK MANAGEMENT ROUTES
// ==========================================

// Download Stock Upload Template (ADMIN, SUPER_ADMIN)
router.get('/template/download', requireAdmin, stockController.downloadStockTemplate);

// Add or Update Stock (ADMIN, SUPER_ADMIN)
router.post('/add-update', requireAdmin, stockController.addOrUpdateStock);

// Bulk Upload Stock (ADMIN, SUPER_ADMIN)
router.post('/bulk-upload', requireAdmin, upload.single('file'), stockController.bulkUploadStock);

// Get Stock List (ADMIN, SUPER_ADMIN)
router.get('/list', requireAdmin, stockController.getStockList);

// ==========================================
// STOCK ALERT ROUTES
// ==========================================

// Get Low Stock Alerts (ADMIN, SUPER_ADMIN) - MOVED UP BEFORE DYNAMIC ROUTES
router.get('/alerts/list', requireAdmin, stockController.getLowStockAlerts);

// Acknowledge Alert (ADMIN, SUPER_ADMIN)
router.patch('/alerts/:alertId/acknowledge', requireAdmin, stockController.acknowledgeAlert);

// ==========================================
// AUDIT LOG ROUTES
// ==========================================

// Get Stock Audit Logs (SUPER_ADMIN only) - MOVED UP BEFORE DYNAMIC ROUTES
router.get('/audit-logs', requireSuperAdmin, stockController.getStockAuditLogs);

// ==========================================
// DYNAMIC ROUTES (Must be last)
// ==========================================

// Get Stock by SKU + Size (ADMIN, SUPER_ADMIN)
// WARN: This must be the LAST GET route as it captures /:sku/:size
router.get('/:sku/:size', requireAdmin, stockController.getStockBySku);

module.exports = router;

