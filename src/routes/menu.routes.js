const express = require("express");
const router = express.Router();
const menuController = require("../controllers/menu.controller");
const authenticate = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/role.middleware");

// Public routes - Get menus by role
router.get("/:role/menus", menuController.getMenusByRole);

// Protected routes - Menu management (ADMIN only)
router.get("/", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), menuController.getAllMenus);
router.post("/", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), menuController.createMenu);
router.put("/:id", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), menuController.updateMenu);
router.delete("/:id", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), menuController.deleteMenu);
router.patch("/:id/toggle", authenticate, authorizeRoles('ADMIN', 'SUPER_ADMIN'), menuController.toggleMenuStatus);



module.exports = router;