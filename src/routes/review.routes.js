const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/review.controller');
const authenticate = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');
const upload = require('../config/multer.config');

// Public
router.get('/product/:productId', reviewController.getProductReviews);

// Protected (User)
router.post('/add', authenticate, upload.array('images', 5), reviewController.addReview);

// Admin
router.get('/all', [authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN')], reviewController.getAllReviews);
router.put('/:id/status', [authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN')], reviewController.updateReviewStatus);
router.put('/:id', [authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), upload.array('images', 5)], reviewController.updateReview);
router.delete('/:id', [authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN')], reviewController.deleteReview);

module.exports = router;
