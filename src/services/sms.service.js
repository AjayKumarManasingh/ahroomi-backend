const twilio = require('twilio');

class SmsService {
    constructor() {
        // If SIMULATE_EMAIL is true, we also simulate SMS by default to prevent blockage in local development
        this.simulateSms =
            (process.env.NODE_ENV === "development" && process.env.SIMULATE_EMAIL === "true") ||
            process.env.SIMULATE_SMS === "true";

        this.accountSid = process.env.TWILIO_ACCOUNT_SID;
        this.authToken = process.env.TWILIO_AUTH_TOKEN;
        this.fromPhone = process.env.TWILIO_PHONE_NUMBER;

        if (this.simulateSms) {
            console.log("📱 SMS simulation enabled — no real SMS will be sent.");
            return;
        }

        if (!this.accountSid || !this.authToken || !this.fromPhone) {
            console.warn("⚠️ Twilio SMS configuration incomplete - SMS will be simulated");
            this.simulateSms = true;
            return;
        }

        try {
            this.client = new twilio(this.accountSid, this.authToken);
        } catch (err) {
            console.error("❌ Failed to initialize Twilio client:", err.message);
            this.simulateSms = true;
        }
    }

    async sendOtp(phone, otp) {
        if (!phone) {
            console.warn("⚠️ Phone number is missing — skipping SMS OTP");
            return { success: false, error: "Phone number is missing" };
        }

        let formattedPhone = phone.trim();
        if (!formattedPhone.startsWith('+')) {
            if (formattedPhone.length === 10) {
                formattedPhone = `+91${formattedPhone}`;
            } else {
                formattedPhone = `+${formattedPhone}`;
            }
        }

        if (this.simulateSms) {
            console.log(`📱 [SIMULATED SMS] OTP: ${otp} → ${formattedPhone}`);
            return { success: true, messageId: "simulated-sms-id" };
        }

        try {
            console.log(`📱 Sending SMS OTP to: ${formattedPhone}`);
            const message = await this.client.messages.create({
                body: `Your Super Admin Login OTP for Ahroomi is ${otp}. Valid for 5 minutes.`,
                from: this.fromPhone,
                to: formattedPhone
            });
            console.log(`✅ SMS sent successfully: ${message.sid}`);
            return { success: true, messageId: message.sid };
        } catch (error) {
            console.error("❌ Twilio SMS Error:", error.message);
            return { success: false, error: error.message };
        }
    }
}

module.exports = new SmsService();
