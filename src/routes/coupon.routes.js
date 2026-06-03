const express = require('express');
const router = express.Router();
const couponController = require('../controllers/coupon.controller');
const protect = require('../middlewares/auth.middleware');
const upload = require('../middlewares/upload.middleware');

// Public route - Apply coupon
router.post('/apply', couponController.applyCoupon);

// Admin routes
router.use(protect); // All routes below require authentication

router.post('/', couponController.createCoupon);
router.get('/', couponController.getAllCoupons);
router.get('/:id', couponController.getCouponById);
router.put('/:id', couponController.updateCoupon);
router.delete('/:id', couponController.deleteCoupon);

// Bulk upload
router.post('/bulk-upload', upload.single('file'), couponController.bulkUploadCoupons);

// Usage reports
router.get('/reports/usage', couponController.getUsageReport);
router.get('/reports/:couponCode/usage', couponController.getCouponUsageReport);

// Super Admin only routes
const requireSuperAdmin = (req, res, next) => {
    if (req.user.role !== 'SUPER_ADMIN') {
        return res.status(403).json({ outcome: false, message: 'Access denied' });
    }
    next();
};

router.get('/pending/list', requireSuperAdmin, couponController.getPendingCoupons);
router.post('/:id/approve', requireSuperAdmin, couponController.approveCoupon);
router.post('/:id/reject', requireSuperAdmin, couponController.rejectCoupon);

module.exports = router;
