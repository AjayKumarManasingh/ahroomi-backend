const UserSql = require("../models/sql/User");
const redis = require("../utils/redis.util");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const EmailService = require("./email.service");
const SmsService = require("./sms.service");
const EncryptionService = require("./encryption.service");
const FrontendEncryptionService = require("./frontend-encryption.service");

function generateTokens(user) {
  const accessToken = jwt.sign(
    { 
      id: user.id || user._id, 
      role: user.role, 
      isActive: user.is_active !== undefined ? user.is_active : user.isActive 
    },
    process.env.JWT_SECRET || 'secret',
    { expiresIn: "8h" }
  );

  const refreshToken = jwt.sign(
    { id: user.id || user._id },
    process.env.JWT_REFRESH_SECRET || 'refresh_secret',
    { expiresIn: "7d" }
  );

  return { accessToken, refreshToken };
}

function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

class AuthService {
  static async register(data) {
    const { name, email, password, role } = data;

    const existing = await UserSql.findOne({ where: { email } });
    if (existing) throw new Error("User already exists");

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await UserSql.create({
      user_code: 'USR' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 100).toString(),
      first_name: name.split(' ')[0],
      middle_name: null,
      last_name: name.split(' ').slice(1).join(' ') || '.',
      email,
      phone: data.phone || Math.floor(1000000000 + Math.random() * 9000000000).toString(),
      password: hashedPassword,
      role: role || "USER",
      is_active: true
    });

    const tokens = generateTokens(user);

    return {
      message: "User registered successfully",
      user,
      tokens,
    };
  }

  static async login(data, res) {
    const { email, password } = data;

    const user = await UserSql.findOne({ where: { email } });
    if (!user) throw new Error("Invalid email or password");

    const match = await bcrypt.compare(password, user.password);
    if (!match) throw new Error("Invalid email or password");

    const tokens = generateTokens(user);

    // Set cookies with tokens
    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000, // 8 hours
      sameSite: 'lax'
    });

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      sameSite: 'lax'
    });

    return {
      message: "Login successful",
      user,
    };
  }

  static async cmsLogin(data, res) {
    const { username, password } = data;

    // For CMS login, we'll check against the database for a user with CMS role
    // We expect the username to be an email address
    const user = await UserSql.findOne({ where: { email: username, role: "CMS" } });

    if (!user) throw new Error("Invalid email or password");

    const match = await bcrypt.compare(password, user.password);
    if (!match) throw new Error("Invalid email or password");

    const tokens = generateTokens(user);

    // Set cookies with tokens
    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000, // 8 hours
      sameSite: 'lax'
    });

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      sameSite: 'lax'
    });

    return {
      message: "CMS Login successful",
      user,
    };
  }

  static async secureCmsLogin(data, res) {
    try {
      let username, password;

      if (data.encryptedData && data.iv) {
        const decryptedData = FrontendEncryptionService.decryptFromFrontend(
          data.encryptedData,
          data.iv
        );
        const parsedData = JSON.parse(decryptedData);
        username = parsedData.username;
        password = parsedData.password;
      } else {
        username = data.username;
        password = data.password;
      }

      // For CMS login, we'll check against the database for a user with CMS role
      // We expect the username to be an email address
      const user = await UserSql.findOne({ where: { email: username, role: "CMS" } });

      if (!user) throw new Error("Invalid email or password");

      const match = await bcrypt.compare(password, user.password);
      if (!match) throw new Error("Invalid email or password");

      const tokens = generateTokens(user);

      res.cookie('accessToken', tokens.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 8 * 60 * 60 * 1000,
        sameSite: 'lax'
      });

      res.cookie('refreshToken', tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        sameSite: 'lax'
      });

      return {
        message: "Secure CMS Login successful",
        user,
      };
    } catch (error) {
      throw new Error("Decryption failed or invalid credentials: " + error.message);
    }
  }

  static async adminLogin(data, res) {
    let email, password;

    if (data.encryptedData && data.iv) {
      const decryptedData = FrontendEncryptionService.decryptFromFrontend(
        data.encryptedData,
        data.iv
      );
      const parsedData = JSON.parse(decryptedData);
      email = parsedData.email;
      password = parsedData.password;
    } else {
      email = data.email;
      password = data.password;
    }

    const emailRegex = /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
    if (!emailRegex.test(email)) {
      throw new Error("Invalid email format");
    }

    // Check for both ADMIN and SUPER_ADMIN users
    const existingUser = await UserSql.findOne({ where: { email: email } });

    if (!existingUser) {
      throw new Error("Invalid email or password");
    }

    // Check if user is active
    if (!existingUser.is_active) {
      throw new Error("Account is deactivated. Please contact system administrator.");
    }

    const match = await bcrypt.compare(password, existingUser.password);
    if (!match) {
      throw new Error("Invalid email or password");
    }

    // If user is SUPER_ADMIN, trigger OTP verification
    if (existingUser.role === "SUPER_ADMIN") {
      const otp = generateOtp();

      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

      // Use Redis instead of MongoDB for OTP (Faster and automatic expiry)
      const otpKey = `otp:${email}`;
      await redis.set(otpKey, { otp, loginEmail: email }, 300); // 5 minutes expiry

      const emailResult = await EmailService.sendOtp(email, otp);
      let smsResult = { success: true };
      if (existingUser.phone) {
        smsResult = await SmsService.sendOtp(existingUser.phone, otp);
      } else {
        console.warn("⚠️ [SMS] Super Admin has no phone number configured. SMS skipped.");
      }

      const isSimulationMode = process.env.NODE_ENV === 'development' && process.env.SIMULATE_EMAIL === 'true';

      if (!emailResult.success && !smsResult.success && !isSimulationMode) {
        if (process.env.NODE_ENV === 'development') {
          console.warn("⚠️ [SMTP FAILED] Failed to send OTP via SMTP. Falling back to SIMULATION MODE in development.");
          console.warn(`🔑 [SIMULATION] Your Super Admin OTP is: ${otp}`);
        } else {
          let errorMessage = "Failed to send OTP email and mobile SMS";

          if (emailResult.error && emailResult.error.includes("Invalid login")) {
            errorMessage = "Email authentication failed. Please check your email configuration.";
          }

          throw new Error(errorMessage);
        }
      }

      return {
        message: "OTP sent to your email and mobile",
        email
      };
    } else {
      // For regular ADMIN users, perform direct login
      const tokens = generateTokens(existingUser);

      res.cookie('accessToken', tokens.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 8 * 60 * 60 * 1000,
        sameSite: 'lax'
      });

      res.cookie('refreshToken', tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        sameSite: 'lax'
      });

      return {
        message: "Admin Login successful",
        user: existingUser,
        token: tokens.accessToken,
        refreshToken: tokens.refreshToken
      };
    }
  }

  static async verifyOtp(data, res) {
    let email, otp;

    if (data.encryptedData && data.iv) {
      const decryptedData = FrontendEncryptionService.decryptFromFrontend(
        data.encryptedData,
        data.iv
      );
      const parsedData = JSON.parse(decryptedData);
      email = parsedData.email;
      otp = parsedData.otp;
    } else if (data.encryptedData && data.authTag) {
      const decryptedData = FrontendEncryptionService.decryptWithFixedIV(
        data.encryptedData,
        data.authTag
      );
      const parsedData = JSON.parse(decryptedData);
      email = parsedData.email;
      otp = parsedData.otp;
    } else {
      email = data.email;
      otp = data.otp;
    }

    if (!email || !otp) {
      throw new Error("Email and OTP are required");
    }

    const emailRegex = /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
    if (!emailRegex.test(email)) {
      throw new Error("Invalid email format");
    }

    if (!/^\d{6}$/.test(otp)) {
      throw new Error("Invalid OTP format");
    }

    // Check for user account in SQL
    const existingUser = await UserSql.findOne({ where: { email: email } });
    if (!existingUser) {
      throw new Error("Account not found. Please check your email address.");
    }

    // Check if user is active
    if (!existingUser.is_active) {
      throw new Error("Account is deactivated. Please contact system administrator.");
    }

    // Verify that this user was sent an OTP from Redis
    const otpKey = `otp:${email}`;
    const otpRecord = await redis.get(otpKey);

    if (!otpRecord) {
      throw new Error("OTP not found or expired. Please request a new OTP.");
    }

    // Verify OTP
    if (otpRecord.otp !== otp) {
      throw new Error("Invalid OTP");
    }

    // Check email match
    if (otpRecord.loginEmail && otpRecord.loginEmail !== email) {
      throw new Error("Email mismatch. Please use the same email used during login request.");
    }

    // Delete OTP record after successful verification
    await redis.del(otpKey);

    // Generate tokens based on user role
    const tokens = generateTokens(existingUser);

    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000,
      sameSite: 'lax'
    });

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'lax'
    });

    return {
      message: `${existingUser.role} Login successful`,
      user: existingUser,
      token: tokens.accessToken,
      refreshToken: tokens.refreshToken
    };
  }

  static async refreshToken(token, res) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET || 'refresh_secret');
      const user = await UserSql.findByPk(decoded.id);

      if (!user) throw new Error("Invalid refresh token");

      const tokens = generateTokens(user);

      res.cookie('accessToken', tokens.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 8 * 60 * 60 * 1000,
        sameSite: 'lax'
      });

      res.cookie('refreshToken', tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        sameSite: 'lax'
      });

      return {
        message: "Token refreshed successfully",
      };
    } catch (error) {
      throw new Error("Invalid refresh token");
    }
  }
}

// Admin Login without OTP (Direct login)
AuthService.adminLoginWithoutOtp = async (data, res) => {
  try {
    let email, password;

    if (data.encryptedData && data.iv) {
      const decryptedData = FrontendEncryptionService.decryptFromFrontend(
        data.encryptedData,
        data.iv
      );
      const parsedData = JSON.parse(decryptedData);
      email = parsedData.email;
      password = parsedData.password;
    } else {
      email = data.email;
      password = data.password;
    }

    const emailRegex = /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
    if (!emailRegex.test(email)) {
      throw new Error("Invalid email format");
    }

    const existingUser = await UserSql.findOne({ where: { email: email, role: "ADMIN" } });

    if (!existingUser) {
      throw new Error("Invalid email or password");
    }

    // Check if user is active
    if (!existingUser.is_active) {
      throw new Error("Account is deactivated. Please contact system administrator.");
    }

    const match = await bcrypt.compare(password, existingUser.password);
    if (!match) {
      throw new Error("Invalid email or password");
    }

    const tokens = generateTokens(existingUser);

    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000,
      sameSite: 'lax'
    });

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'lax'
    });

    return {
      message: "Admin Login successful",
      user: existingUser,
    };
  } catch (error) {
    throw new Error(error.message);
  }
};

// Super Admin Login Methods
AuthService.superAdminLogin = async (data, res) => {
  try {
    const { email, password } = data;

    const emailRegex = /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
    if (!emailRegex.test(email)) {
      throw new Error("Invalid email format");
    }

    const user = await UserSql.findOne({ where: { email: email, role: "SUPER_ADMIN" } });

    if (!user) {
      throw new Error("Invalid email or password");
    }

    // Check if user is active
    if (!user.is_active) {
      throw new Error("Account is deactivated. Please contact system administrator.");
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      throw new Error("Invalid email or password");
    }

    // Generate OTP for super admin login
    const otp = generateOtp();
    
    // Save OTP to Redis (avoiding Mongo/SQL OTP tables)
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
      if (process.env.NODE_ENV === 'development') {
        console.warn("⚠️ [SMTP FAILED] Failed to send OTP via SMTP. Falling back to SIMULATION MODE in development.");
        console.warn(`🔑 [SIMULATION] Your Super Admin OTP is: ${otp}`);
      } else {
        let errorMessage = "Failed to send OTP email and mobile SMS";

        if (emailResult.error && emailResult.error.includes("Invalid login")) {
          errorMessage = "Email authentication failed. Please check your email configuration.";
        }

        throw new Error(errorMessage);
      }
    }

    return {
      message: "OTP sent to your email and mobile",
      email
    };
  } catch (error) {
    throw new Error(error.message);
  }
};

AuthService.verifySuperAdminOtp = async (data, res) => {
  try {
    let email, otp;

    if (data.encryptedData && data.iv) {
      const decryptedData = FrontendEncryptionService.decryptFromFrontend(
        data.encryptedData,
        data.iv
      );
      const parsedData = JSON.parse(decryptedData);
      email = parsedData.email;
      otp = parsedData.otp;
    } else if (data.encryptedData && data.authTag) {
      const decryptedData = FrontendEncryptionService.decryptWithFixedIV(
        data.encryptedData,
        data.authTag
      );
      const parsedData = JSON.parse(decryptedData);
      email = parsedData.email;
      otp = parsedData.otp;
    } else {
      email = data.email;
      otp = data.otp;
    }

    if (!email || !otp) {
      throw new Error("Email and OTP are required");
    }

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

    // Check if user is active
    if (!user.is_active) {
      throw new Error("Account is deactivated. Please contact system administrator.");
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

    const tokens = generateTokens(user);

    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000,
      sameSite: 'lax'
    });

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'lax'
    });

    return {
      message: "Super Admin Login successful",
      user,
    };
  } catch (error) {
    throw new Error(error.message);
  }
};

module.exports = AuthService;