const express = require('express');
const router = express.Router();
const controller = require('../controllers/cart.controller');
// const { protect } = require('../middlewares/authSql.middleware'); // Optional protection

router.get('/', controller.getCart);
router.post('/add', controller.addToCart);
router.post('/remove', controller.removeFromCart);
router.post('/update', controller.updateQuantity);
router.post('/merge', controller.mergeCart);

module.exports = router;
