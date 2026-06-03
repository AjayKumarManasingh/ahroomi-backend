const UserSql = require('../models/sql/User');
const OtpSql = require('../models/sql/Otp');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { Sequelize } = require('sequelize');
const twilio = require('twilio');
require('dotenv').config(); // Ensure env vars are loaded

// Helper to generate 6 digit OTP
const generateOTP = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

const generateUserCode = () => {
    return 'USR' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 100).toString();
};

const getTwilioClient = () => {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    if (accountSid && authToken) {
        return new twilio(accountSid, authToken);
    }
    return null;
};

const sendEmail = require('../utils/sendEmail');

exports.sendOtp = async (req, res) => {
    try {
        const { identifier } = req.body; // email or mobile

        if (!identifier) {
            return res.status(400).json({ success: false, message: 'Identifier (email/mobile) is required' });
        }

        const cleanIdentifier = identifier.trim();
        const isEmail = cleanIdentifier.includes('@');
        let user = null;

        // Find user by provided identifier
        if (isEmail) {
            user = await UserSql.findOne({ where: { email: cleanIdentifier } });
        } else {
            user = await UserSql.findOne({ where: { phone: cleanIdentifier } });
        }

        const otpCode = generateOTP();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        // Determine OTP Type
        const otpType = user ? 'login' : 'signup';

        // Invalidate previous OTPs - Use user_id or channel-based lookup
        if (user) {
            await OtpSql.update({ is_latest: false }, { where: { user_id: user.id } });
        } else {
            // For signup without user_id, we can't invalidate by identifier
            // Skip invalidation for new users - only create new OTPs
            console.log('New user signup - skipping OTP invalidation');
        }

        // Send OTP to BOTH email and mobile
        const emailToSend = user ? user.email : (isEmail ? cleanIdentifier : null);
        const mobileToSend = user ? user.phone : (!isEmail ? cleanIdentifier : null);

        // Create OTP records for both channels
        if (emailToSend) {
            await OtpSql.create({
                user_id: user ? user.id : null,
                otp_code: otpCode,
                otp_type: otpType,
                channel: 'email',
                expires_on: expiresAt,
                is_used: false,
                is_latest: true
            });
        }

        if (mobileToSend) {
            await OtpSql.create({
                user_id: user ? user.id : null,
                otp_code: otpCode,
                otp_type: otpType,
                channel: 'sms',
                expires_on: expiresAt,
                is_used: false,
                is_latest: true
            });
        }

        console.log(`Generated OTP for ${cleanIdentifier} (${otpType}): ${otpCode}`);

        // Send Email
        if (emailToSend) {
            try {
                const message = `Your OTP for Ahroomi is ${otpCode}. It is valid for 10 minutes.`;
                await sendEmail({
                    email: emailToSend,
                    subject: 'Ahroomi Login Verification',
                    message,
                    html: `<p>Your OTP for Ahroomi is <strong>${otpCode}</strong>. It is valid for 10 minutes.</p>`
                });
                console.log(`Email OTP sent to ${emailToSend}`);
            } catch (emailError) {
                console.error("Email send failed", emailError);
            }
        }

        // Send SMS (Twilio)
        if (mobileToSend) {
            const client = getTwilioClient();
            if (client && process.env.TWILIO_PHONE_NUMBER) {
                try {
                    let formattedMobile = mobileToSend;
                    if (!mobileToSend.startsWith('+')) {
                        formattedMobile = `+91${mobileToSend}`;
                    }
                    await client.messages.create({
                        body: `Your OTP for Ahroomi is ${otpCode}. Valid for 10 minutes.`,
                        from: process.env.TWILIO_PHONE_NUMBER,
                        to: formattedMobile
                    });
                    console.log(`Twilio SMS sent to ${formattedMobile}`);
                } catch (twilioError) {
                    console.error('Twilio SMS Failed:', twilioError.message);
                }
            } else {
                console.warn('Twilio credentials missing.');
            }
        }

        return res.status(200).json({
            success: true,
            message: `OTP sent to both email and mobile successfully`,
            otpType,
            hasEmail: !!emailToSend,
            hasMobile: !!mobileToSend
        });

    } catch (error) {
        console.error('Send OTP Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

// Login with Password (Standard)
// Login with Password (Standard) -> Now Trigger OTP
exports.login = async (req, res) => {
    try {
        const { identifier, password } = req.body;
        console.log('--- [authSql.controller.js] login debug ---');
        console.log('Decrypted incoming identifier:', identifier);
        console.log('Decrypted incoming password:', password);

        if (!identifier || !password) {
            console.log('Error: Missing identifier or password');
            return res.status(400).json({ success: false, message: 'Please provide email/mobile and password' });
        }

        const cleanIdentifier = identifier.trim();
        const isEmail = cleanIdentifier.includes('@');

        let user;
        if (isEmail) {
            user = await UserSql.findOne({ where: { email: cleanIdentifier } });
        } else {
            user = await UserSql.findOne({ where: { phone: cleanIdentifier } });
        }
        console.log('Database user record retrieved:', user ? { id: user.id, email: user.email, phone: user.phone, password_hash: user.password } : 'NULL');

        if (!user) {
            console.log('Error: User not found in database for identifier:', cleanIdentifier);
            return res.status(400).json({ success: false, message: 'Invalid credentials' });
        }

        let isMatch = false;
        try {
            if (user.password) {
                isMatch = await bcrypt.compare(password, user.password);
            }
        } catch (compareError) {
            console.error('Password comparison failed (possibly due to unhashed or invalid password format):', compareError);
        }
        console.log('Bcrypt password match result (isMatch):', isMatch);

        if (!isMatch) {
            console.log('Error: Password mismatch for user:', user.email);
            return res.status(400).json({ success: false, message: 'Invalid credentials' });
        }

        // Password matched. Now Generate and Send OTP to BOTH email and mobile.
        const otpCode = generateOTP();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        console.log('User data:', { id: user.id, email: user.email, phone: user.phone });

        // Invalidate previous OTPs
        await OtpSql.update({ is_latest: false }, { where: { user_id: user.id } });

        // Create OTP records for BOTH channels - send to both email and phone
        try {
            // Always create email OTP if user has email
            if (user.email && user.email.trim()) {
                const emailData = {
                    user_id: Number(user.id),
                    otp_code: otpCode,
                    otp_type: 'login',
                    channel: 'email',
                    expires_on: expiresAt,
                    is_used: false,
                    is_latest: true
                };
                console.log('Creating email OTP with data:', emailData);
                await OtpSql.create(emailData);
                console.log('✓ Email OTP created successfully for:', user.email);
            } else {
                console.warn('User has no email, skipping email OTP');
            }

            // Always create SMS OTP if user has phone
            if (user.phone && user.phone.trim()) {
                const smsData = {
                    user_id: Number(user.id),
                    otp_code: otpCode,
                    otp_type: 'login',
                    channel: 'sms',
                    expires_on: expiresAt,
                    is_used: false,
                    is_latest: true
                };
                console.log('Creating SMS OTP with data:', smsData);
                await OtpSql.create(smsData);
                console.log('✓ SMS OTP created successfully for:', user.phone);
            } else {
                console.warn('User has no phone, skipping SMS OTP');
            }
        } catch (otpError) {
            console.error('OTP Creation Error Details:', {
                message: otpError.message,
                errors: otpError.errors,
                stack: otpError.stack
            });
            throw otpError;
        }

        console.log(`Login OTP generated for ${user.email} / ${user.phone}: ${otpCode}`);

        // Send Email
        try {
            const message = `Your Login OTP for Ahroomi is ${otpCode}. It is valid for 10 minutes.`;
            await sendEmail({
                email: user.email,
                subject: 'Ahroomi Login Verification',
                message,
                html: `<p>Your Login OTP for Ahroomi is <strong>${otpCode}</strong>. It is valid for 10 minutes.</p>`
            });
            console.log(`Email OTP sent to ${user.email}`);
        } catch (emailError) {
            console.error("Email send failed", emailError);
        }

        // Send SMS
        const client = getTwilioClient();
        if (client && process.env.TWILIO_PHONE_NUMBER) {
            try {
                let formattedPhone = user.phone;
                if (!formattedPhone.startsWith('+')) {
                    formattedPhone = `+91${formattedPhone}`;
                }
                await client.messages.create({
                    body: `Your Login OTP for Ahroomi is ${otpCode}.`,
                    from: process.env.TWILIO_PHONE_NUMBER,
                    to: formattedPhone
                });
                console.log(`Twilio SMS sent to ${formattedPhone}`);
            } catch (twilioError) {
                console.error('Twilio SMS Failed:', twilioError.message);
            }
        } else {
            console.warn('Twilio credentials missing.');
        }

        return res.status(200).json({
            success: true,
            message: `OTP sent to both email and mobile`,
            otpRequired: true
        });

    } catch (error) {
        console.error('Login Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

// Helper token response
const sendTokenResponse = (user, statusCode, res) => {
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'secret', {
        expiresIn: '30d' // Long lived for persistent login as requested
    });

    const refreshToken = jwt.sign({ id: user.id }, process.env.JWT_SECRET || 'secret', {
        expiresIn: '30d'
    });

    const options = {
        expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax' // Important for some browser persistent behaviors
    };

    res.status(statusCode)
        .cookie('refreshToken', refreshToken, options)
        .cookie('userToken', token, options) // Set Access Token in Cookie (HttpOnly)
        .json({
            success: true,
            token,
            user: {
                name: `${user.first_name} ${user.middle_name || ''} ${user.last_name}`.trim().replace(/\s+/g, ' '),
                email: user.email,
                mobile: user.phone,
                profile_image: user.profile_image
            }
        });
};

exports.verifyLogin = async (req, res) => {
    try {
        const { identifier, otp } = req.body;

        if (!identifier || !otp) {
            return res.status(400).json({ success: false, message: 'Identifier and OTP are required' });
        }

        // Find user first to get user_id
        const isEmail = identifier.includes('@');
        const user = await UserSql.findOne({
            where: isEmail ? { email: identifier } : { phone: identifier }
        });

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        // Find Valid OTP
        const otpRecord = await OtpSql.findOne({
            where: {
                user_id: user.id,
                otp_code: otp,
                is_used: false,
                is_latest: true
            }
        });

        if (!otpRecord) {
            return res.status(400).json({ success: false, message: 'Invalid OTP' });
        }

        if (new Date() > new Date(otpRecord.expires_on)) {
            return res.status(400).json({ success: false, message: 'OTP Expired' });
        }

        // Mark Used
        otpRecord.is_used = true;
        await otpRecord.save();

        sendTokenResponse(user, 200, res);

    } catch (error) {
        console.error('Verify Login Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

exports.verifySignup = async (req, res) => {
    try {
        const { name, email, mobile, password, otp } = req.body;
        // Check missing fields...
        if (!name || !email || !mobile || !password || !otp) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }

        const cleanMobile = mobile.trim();
        const cleanEmail = email.trim();

        // Verify OTP - Look for valid OTP by channel (sms or email)
        let otpRecord = await OtpSql.findOne({
            where: {
                channel: 'sms',
                otp_code: otp,
                is_used: false,
                is_latest: true
            }
        });

        if (!otpRecord) {
            otpRecord = await OtpSql.findOne({
                where: {
                    channel: 'email',
                    otp_code: otp,
                    is_used: false,
                    is_latest: true
                }
            });
        }

        if (!otpRecord) {
            return res.status(400).json({ success: false, message: 'Invalid OTP' });
        }

        if (new Date() > new Date(otpRecord.expires_on)) {
            return res.status(400).json({ success: false, message: 'OTP Expired' });
        }

        const checkUser = await UserSql.findOne({
            where: {
                [Sequelize.Op.or]: [{ email: cleanEmail }, { phone: cleanMobile }]
            }
        });

        if (checkUser) {
            return res.status(400).json({ success: false, message: 'User already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await UserSql.create({
            user_code: generateUserCode(),
            first_name: name.split(' ')[0],
            middle_name: null,
            last_name: name.split(' ').slice(1).join(' ') || '.',
            email: cleanEmail,
            phone: cleanMobile,
            password: hashedPassword,
            role: 'user',
            is_email_verified: otpRecord.channel === 'email',
            is_phone_verified: otpRecord.channel === 'sms'
        });

        otpRecord.is_used = true;
        otpRecord.user_id = newUser.id;
        await otpRecord.save();

        sendTokenResponse(newUser, 201, res);

    } catch (error) {
        console.error('Verify Signup Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

// Refresh Token
exports.refreshToken = async (req, res) => {
    try {
        if (!refreshToken) {
            return res.status(200).json({ success: false, message: 'Not authorized, no refresh token' });
        }

        const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET || 'secret');
        const user = await UserSql.findByPk(decoded.id);

        if (!user) {
            return res.status(200).json({ success: false, message: 'User not found' });
        }

        // Issue new access token
        const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'secret', {
            expiresIn: '30d'
        });

        const options = {
            expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax'
        };

        return res.status(200)
            .cookie('userToken', token, options) // Refresh/Set cookie on refresh
            .json({
                success: true,
                token,
                user: {
                    name: `${user.first_name} ${user.middle_name || ''} ${user.last_name}`.trim().replace(/\s+/g, ' '),
                    email: user.email,
                    mobile: user.phone,
                    profile_image: user.profile_image
                }
            });

    } catch (error) {
        console.error('Refresh Token Error:', error);
        return res.status(200).json({ success: false, message: 'Not authorized, token failed' });
    }
};

// Logout
exports.logout = async (req, res) => {
    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
    };

    res.clearCookie('refreshToken', options);
    res.clearCookie('userToken', options);

    return res.status(200).json({ success: true, message: 'Logged out successfully' });
};

// Reset Password with OTP
exports.resetPassword = async (req, res) => {
    try {
        const { identifier, otp, newPassword } = req.body;

        if (!identifier || !otp || !newPassword) {
            return res.status(400).json({ success: false, message: 'Identifier, OTP, and new password are required' });
        }

        const cleanIdentifier = identifier.trim();
        const isEmail = cleanIdentifier.includes('@');
        
        const user = await UserSql.findOne({
            where: isEmail ? { email: cleanIdentifier } : { phone: cleanIdentifier }
        });

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        // Find Valid OTP
        const otpRecord = await OtpSql.findOne({
            where: {
                user_id: user.id,
                otp_code: otp,
                is_used: false,
                is_latest: true
            }
        });

        if (!otpRecord) {
            return res.status(400).json({ success: false, message: 'Invalid OTP' });
        }

        if (new Date() > new Date(otpRecord.expires_on)) {
            return res.status(400).json({ success: false, message: 'OTP Expired' });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        user.password = hashedPassword;
        await user.save();

        // Mark OTP Used
        otpRecord.is_used = true;
        await otpRecord.save();

        return res.status(200).json({ success: true, message: 'Password reset successfully. You can now login.' });
    } catch (error) {
        console.error('Reset Password Error:', error);
        return res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

