const express = require("express");
const router = express.Router();
const authenticate = require("../middlewares/auth.middleware");
const UserSql = require("../models/sql/User");
const bcrypt = require("bcrypt");

router.get("/profile", authenticate, async (req, res) => {
  try {
    res.status(200).json({
      message: "Profile fetched successfully",
      user: req.user
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

router.put("/profile", authenticate, async (req, res) => {
  try {
    const { name, email, mobile, password, confirmPassword } = req.body;

    const user = await UserSql.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const updateData = {};
    if (name) {
      updateData.first_name = name.split(' ')[0];
      updateData.last_name = name.split(' ').slice(1).join(' ') || '.';
    }
    if (email) updateData.email = email;
    if (mobile !== undefined) updateData.phone = mobile;

    if (password) {
      if (password !== confirmPassword) {
        return res.status(400).json({ message: "Passwords do not match" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      updateData.password = hashedPassword;
    }

    await user.update(updateData);

    const updatedUser = await UserSql.findByPk(user.id);

    res.status(200).json({
      message: "Profile updated successfully",
      user: updatedUser
    });
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;