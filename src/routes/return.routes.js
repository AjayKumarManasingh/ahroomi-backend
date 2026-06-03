const express = require('express');
const router = express.Router();
const returnController = require('../controllers/return.controller');
const { protect: authenticate } = require('../middlewares/authSql.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

// User Routes
router.post('/request', authenticate, returnController.createReturnRequest);
router.get('/my-returns', authenticate, returnController.getMyReturns);

// Admin Routes
router.get('/all', [authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN', 'user')], returnController.getAllReturnRequests);
router.put('/:id/status', [authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN', 'user')], returnController.updateReturnStatus);

module.exports = router;
