const express = require("express");
const router = express.Router();
const UserManagementController = require("../controllers/user.management.controller");
const { authenticate, isSuperAdmin, authorizeRoles } = require("../middlewares/role.middleware");

// Public routes for super admin login with OTP
router.post("/super-admin/login", UserManagementController.superAdminLogin);
router.post("/super-admin/verify-otp", UserManagementController.verifySuperAdminOtp);

// Protected routes - requires authentication
router.use(authenticate);

// Super admin only routes
router.get("/users", isSuperAdmin, UserManagementController.getAllUsers);
router.get("/users/:id", isSuperAdmin, UserManagementController.getUserById);
router.put("/users/:id/role", isSuperAdmin, UserManagementController.updateUserRole);
router.put("/users/:id/status", isSuperAdmin, UserManagementController.updateUserStatus);
router.post("/users", isSuperAdmin, UserManagementController.createUser);
router.delete("/users/:id", isSuperAdmin, UserManagementController.deleteUser);
router.post("/admin", isSuperAdmin, UserManagementController.createAdminAccount);
router.post("/cms", isSuperAdmin, UserManagementController.createCmsAccount);

// Profile update route - users can update their own profile, super admin can update any
router.put("/users/:id/profile", UserManagementController.updateUserProfile);

module.exports = router;