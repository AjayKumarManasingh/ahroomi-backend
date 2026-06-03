const express = require("express");
const router = express.Router();
const priceController = require("../controllers/price.controller");
const authenticate = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");

// Public routes
router.get("/product/:productId", priceController.getPricesByProduct);

// Protected routes - Price management (ADMIN only)
router.get("/", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), priceController.getAllPrices);
router.get("/:id", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), priceController.getPriceById);
router.post("/", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), priceController.createPrice);
router.put("/:id", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), priceController.updatePrice);
router.delete("/:id", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), priceController.deletePrice);

module.exports = router;