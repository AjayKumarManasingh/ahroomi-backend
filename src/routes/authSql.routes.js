const express = require('express');
const router = express.Router();
const { sendOtp, verifyLogin, verifySignup, resetPassword } = require('../controllers/authSql.controller');

router.post('/send-otp', sendOtp);
router.post('/verify-login', verifyLogin);
router.post('/verify-signup', verifySignup);
router.post('/reset-password', resetPassword);
router.post('/login', require('../controllers/authSql.controller').login);
router.post('/refresh-token', require('../controllers/authSql.controller').refreshToken); // Changed to POST often used for refresh
router.post('/logout', require('../controllers/authSql.controller').logout);

module.exports = router;
