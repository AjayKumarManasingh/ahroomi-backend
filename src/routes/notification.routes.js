const express = require("express");
const router = express.Router();
const notificationController = require("../controllers/notification.controller");
const protect = require("../middlewares/auth.middleware");

router.use(protect); // All notification routes require auth

router.get("/", notificationController.getNotifications);
router.put("/:id/read", notificationController.markAsRead);
router.put("/read-all", notificationController.markAllAsRead);

module.exports = router;
