const UserSql = require("../models/sql/User");
const bcrypt = require("bcrypt");
const redis = require("../utils/redis.util");
const EmailService = require("../services/email.service");
const SmsService = require("../services/sms.service");
const jwt = require("jsonwebtoken");
const { Op } = require("sequelize");

const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

exports.getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, role, search } = req.query;

    const where = {};

    if (role) {
      where.role = role;
    }

    if (search) {
      where[Op.or] = [
        { first_name: { [Op.iLike]: `%${search}%` } },
        { last_name: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } }
      ];
    }

    // Don't return super admin users to non-super admins
    if (req.user.role !== "SUPER_ADMIN") {
      where.role = { [Op.ne]: "SUPER_ADMIN" };
    }

    const limitNum = parseInt(limit);
    const pageNum = parseInt(page);
    const offset = (pageNum - 1) * limitNum;

    const { count, rows: users } = await UserSql.findAndCountAll({
      where,
      limit: limitNum,
      offset,
      order: [['created_on', 'DESC']],
      attributes: { exclude: ['password'] }
    });

    const formattedUsers = users.map(u => {
      const plain = u.get({ plain: true });
      plain.name = `${plain.first_name} ${plain.middle_name || ''} ${plain.last_name}`.trim().replace(/\s+/g, ' ');
      plain.isActive = plain.is_active;
      return plain;
    });

    res.status(200).json({
      message: "Users retrieved successfully",
      data: {
        users: formattedUsers,
        totalPages: Math.ceil(count / limitNum),
        currentPage: pageNum,
        total: count
      }
    });
  } catch (error) {
    console.error("Get all users error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await UserSql.findByPk(id, {
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Non-super admins cannot access super admin accounts
    if (req.user.role !== "SUPER_ADMIN" && user.role === "SUPER_ADMIN") {
      return res.status(403).json({
        message: "Access denied. Cannot access super admin account."
      });
    }

    const plain = user.get({ plain: true });
    plain.name = `${plain.first_name} ${plain.middle_name || ''} ${plain.last_name}`.trim().replace(/\s+/g, ' ');
    plain.isActive = plain.is_active;

    res.status(200).json({
      message: "User retrieved successfully",
      data: plain
    });
  } catch (error) {
    console.error("Get user by ID error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};

exports.updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!role || !["ADMIN", "CMS", "USER", "SUPER_ADMIN"].includes(role)) {
      return res.status(400).json({
        message: "Valid role is required (ADMIN, CMS, USER, SUPER_ADMIN)"
      });
    }

    // Only super admin can update roles
    if (req.user.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        message: "Access denied. Only super admin can update user roles."
      });
    }

    // Cannot update super admin's own role
    if (id.toString() === req.user.id.toString() && role !== "SUPER_ADMIN") {
      return res.status(400).json({
        message: "Cannot change your own super admin role."
      });
    }

    const user = await UserSql.findByPk(id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Cannot update another super admin's role
    if (user.role === "SUPER_ADMIN" && id.toString() !== req.user.id.toString()) {
      return res.status(400).json({
        message: "Cannot update another super admin's role."
      });
    }

    await user.update({ role });

    const updatedUser = await UserSql.findByPk(id, {
      attributes: { exclude: ['password'] }
    });

    const plain = updatedUser.get({ plain: true });
    plain.name = `${plain.first_name} ${plain.middle_name || ''} ${plain.last_name}`.trim().replace(/\s+/g, ' ');
    plain.isActive = plain.is_active;

    res.status(200).json({
      message: "User role updated successfully",
      data: plain
    });
  } catch (error) {
    console.error("Update user role error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};

exports.updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== 'boolean') {
      return res.status(400).json({
        message: "isActive must be a boolean value"
      });
    }

    // Only super admin can update user status
    if (req.user.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        message: "Access denied. Only super admin can update user status."
      });
    }

    const user = await UserSql.findByPk(id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Cannot deactivate super admin accounts
    if (user.role === "SUPER_ADMIN") {
      return res.status(400).json({
        message: "Cannot deactivate super admin account."
      });
    }

    await user.update({ is_active: isActive });

    const updatedUser = await UserSql.findByPk(id, {
      attributes: { exclude: ['password'] }
    });

    const plain = updatedUser.get({ plain: true });
    plain.name = `${plain.first_name} ${plain.middle_name || ''} ${plain.last_name}`.trim().replace(/\s+/g, ' ');
    plain.isActive = plain.is_active;

    res.status(200).json({
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: plain
    });
  } catch (error) {
    console.error("Update user status error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};

exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role, mobile } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        message: "Name, email, password, and role are required"
      });
    }

    if (!["ADMIN", "CMS", "USER"].includes(role)) {
      return res.status(400).json({
        message: "Role must be ADMIN, CMS, or USER (cannot create SUPER_ADMIN directly)"
      });
    }

    // Only super admin can create users
    if (req.user.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        message: "Access denied. Only super admin can create users."
      });
    }

    const existing = await UserSql.findOne({ where: { email } });
    if (existing) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await UserSql.create({
      user_code: 'USR' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 100).toString(),
      first_name: name.split(' ')[0],
      middle_name: null,
      last_name: name.split(' ').slice(1).join(' ') || '.',
      email,
      phone: mobile || Math.floor(1000000000 + Math.random() * 9000000000).toString(),
      password: hashedPassword,
      role,
      is_active: true
    });

    const plain = user.get({ plain: true });
    plain.name = `${plain.first_name} ${plain.middle_name || ''} ${plain.last_name}`.trim().replace(/\s+/g, ' ');
    plain.isActive = plain.is_active;
    delete plain.password;

    res.status(201).json({
      message: "User created successfully",
      data: plain
    });
  } catch (error) {
    console.error("Create user error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};

exports.updateUserProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, mobile, password, confirmPassword } = req.body;

    const user = await UserSql.findByPk(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Super admin can update any user profile
    // Regular admin can only update their own profile
    if (req.user.role !== "SUPER_ADMIN") {
      if (req.user.id.toString() !== id.toString()) {
        return res.status(403).json({
          message: "Access denied. Can only update own profile."
        });
      }

      // Admin cannot update role or make other account changes
      if (req.user.role === "ADMIN") {
        return res.status(403).json({
          message: "Access denied. Admins cannot update profiles."
        });
      }
    }

    const updateData = {};
    if (name) {
      updateData.first_name = name.split(' ')[0];
      updateData.last_name = name.split(' ').slice(1).join(' ') || '.';
    }
    if (email && req.user.role === "SUPER_ADMIN") updateData.email = email; // Only super admin can change email
    if (mobile !== undefined) updateData.phone = mobile;

    if (password) {
      if (password !== confirmPassword) {
        return res.status(400).json({ message: "Passwords do not match" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      updateData.password = hashedPassword;
    }

    await user.update(updateData);

    const updatedUser = await UserSql.findByPk(id, {
      attributes: { exclude: ['password'] }
    });

    const plain = updatedUser.get({ plain: true });
    plain.name = `${plain.first_name} ${plain.middle_name || ''} ${plain.last_name}`.trim().replace(/\s+/g, ' ');
    plain.isActive = plain.is_active;

    res.status(200).json({
      message: "Profile updated successfully",
      data: plain
    });
  } catch (error) {
    console.error("Update user profile error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    // Only super admin can delete users
    if (req.user.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        message: "Access denied. Only super admin can delete users."
      });
    }

    const user = await UserSql.findByPk(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Cannot delete super admin accounts
    if (user.role === "SUPER_ADMIN") {
      return res.status(400).json({
        message: "Cannot delete super admin account."
      });
    }

    // Cannot delete own account
    if (id.toString() === req.user.id.toString()) {
      return res.status(400).json({
        message: "Cannot delete your own account."
      });
    }

    await user.destroy();

    res.status(200).json({
      message: "User deleted successfully"
    });
  } catch (error) {
    console.error("Delete user error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};

exports.createAdminAccount = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email, and password are required"
      });
    }

    // Only super admin can create admin accounts
    if (req.user.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        message: "Access denied. Only super admin can create admin accounts."
      });
    }

    const existing = await UserSql.findOne({ where: { email } });
    if (existing) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await UserSql.create({
      user_code: 'USR' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 100).toString(),
      first_name: name.split(' ')[0],
      middle_name: null,
      last_name: name.split(' ').slice(1).join(' ') || '.',
      email,
      phone: Math.floor(1000000000 + Math.random() * 9000000000).toString(),
      password: hashedPassword,
      role: "ADMIN",
      is_active: true
    });

    const plain = user.get({ plain: true });
    plain.name = `${plain.first_name} ${plain.middle_name || ''} ${plain.last_name}`.trim().replace(/\s+/g, ' ');
    plain.isActive = plain.is_active;
    delete plain.password;

    res.status(201).json({
      message: "Admin account created successfully",
      data: plain
    });
  } catch (error) {
    console.error("Create admin account error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};

exports.createCmsAccount = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email, and password are required"
      });
    }

    // Only super admin can create CMS accounts
    if (req.user.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        message: "Access denied. Only super admin can create CMS accounts."
      });
    }

    const existing = await UserSql.findOne({ where: { email } });
    if (existing) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await UserSql.create({
      user_code: 'USR' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 100).toString(),
      first_name: name.split(' ')[0],
      middle_name: null,
      last_name: name.split(' ').slice(1).join(' ') || '.',
      email,
      phone: Math.floor(1000000000 + Math.random() * 9000000000).toString(),
      password: hashedPassword,
      role: "CMS",
      is_active: true
    });

    const plain = user.get({ plain: true });
    plain.name = `${plain.first_name} ${plain.middle_name || ''} ${plain.last_name}`.trim().replace(/\s+/g, ' ');
    plain.isActive = plain.is_active;
    delete plain.password;

    res.status(201).json({
      message: "CMS account created successfully",
      data: plain
    });
  } catch (error) {
    console.error("Create CMS account error:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message
    });
  }
};

exports.superAdminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const emailRegex = /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
    if (!emailRegex.test(email)) {
      throw new Error("Invalid email format");
    }

    const user = await UserSql.findOne({ where: { email: email, role: "SUPER_ADMIN" } });

    if (!user) {
      return res.status(401).json({
        data: null,
        outcome: false,
        message: "Invalid email or password"
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({
        data: null,
        outcome: false,
        message: "Invalid email or password"
      });
    }

    // Generate OTP for super admin login
    const otp = generateOtp();
    
    // Save to Redis
    const otpKey = `otp:${email}`;
    await redis.set(otpKey, { otp, loginEmail: email }, 300); // 5 minutes

    const emailResult = await EmailService.sendOtp(email, otp);
    let smsResult = { success: true };
    if (user.phone) {
      smsResult = await SmsService.sendOtp(user.phone, otp);
    } else {
      console.warn("⚠️ [SMS] Super Admin has no phone number configured. SMS skipped.");
    }

    const isSimulationMode = process.env.NODE_ENV === 'development' && process.env.SIMULATE_EMAIL === 'true';

    if (!emailResult.success && !smsResult.success && !isSimulationMode) {
      let errorMessage = "Failed to send OTP email and mobile SMS";

      if (emailResult.error && emailResult.error.includes("Invalid login")) {
        errorMessage = "Email authentication failed. Please check your email configuration.";
      }

      return res.status(500).json({
        data: null,
        outcome: false,
        message: errorMessage
      });
    }

    return res.status(200).json({
      data: null,
      outcome: true,
      message: "OTP sent to your email and mobile",
      email
    });
  } catch (error) {
    console.error("Super admin login error:", error.message);
    return res.status(401).json({
      data: null,
      outcome: false,
      message: error.message
    });
  }
};

exports.verifySuperAdminOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const emailRegex = /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
    if (!emailRegex.test(email)) {
      throw new Error("Invalid email format");
    }

    if (!/^\d{6}$/.test(otp)) {
      throw new Error("Invalid OTP format");
    }

    const user = await UserSql.findOne({ where: { email: email, role: "SUPER_ADMIN" } });
    if (!user) {
      throw new Error("Super admin account not found.");
    }

    const otpKey = `otp:${email}`;
    const otpRecord = await redis.get(otpKey);

    if (!otpRecord) {
      throw new Error("OTP not found or expired. Please request a new OTP.");
    }

    if (otpRecord.otp !== otp) {
      throw new Error("Invalid OTP");
    }

    if (otpRecord.loginEmail && otpRecord.loginEmail !== email) {
      throw new Error("Email mismatch. Please use the same email used during login request.");
    }

    await redis.del(otpKey);

    // Generate tokens
    const accessToken = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: "8h" }
    );

    const refreshToken = jwt.sign(
      { id: user.id },
      process.env.JWT_REFRESH_SECRET || 'refresh_secret',
      { expiresIn: "7d" }
    );

    // Set cookies
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000, // 8 hours
      sameSite: 'lax'
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      sameSite: 'lax'
    });

    const plain = user.get({ plain: true });
    plain.name = `${plain.first_name} ${plain.middle_name || ''} ${plain.last_name}`.trim().replace(/\s+/g, ' ');
    plain.isActive = plain.is_active;
    delete plain.password;

    return res.status(200).json({
      data: plain,
      outcome: true,
      message: "Super Admin Login successful"
    });
  } catch (error) {
    console.error("Super admin OTP verification error:", error.message);
    return res.status(401).json({
      data: null,
      outcome: false,
      message: error.message
    });
  }
};