const express = require('express');
const router = express.Router();
const controller = require('../controllers/wishlist.controller');
// const { protect } = require('../middlewares/authSql.middleware');

router.get('/', controller.getWishlist);
router.post('/toggle', controller.toggleWishlist);

module.exports = router;
