const express = require('express');
const router = express.Router();
const {
    getProfile, updateProfile, updatePassword,
    getAddresses, addAddress, updateAddress, deleteAddress
} = require('../controllers/userSql.controller');
const { protect } = require('../middlewares/authSql.middleware');

// Apply protection to all routes
router.use(protect);

// Profile
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/change-password', updatePassword);

// Address
router.get('/address', getAddresses);
router.post('/address', addAddress);
router.put('/address/:id', updateAddress);
router.delete('/address/:id', deleteAddress);

module.exports = router;
