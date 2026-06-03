const nodemailer = require('nodemailer');

const sendEmail = async (options) => {
    // Check for either set of keys
    const host = process.env.EMAIL_HOST || process.env.SMTP_HOST;
    const user = process.env.EMAIL_USER || process.env.SMTP_EMAIL;
    const password = process.env.EMAIL_PASS || process.env.SMTP_PASSWORD;
    const portVar = process.env.EMAIL_PORT || process.env.SMTP_PORT;

    if (!host || !user || !password) {
        console.error(`[Email Error] Missing Environment Variables. Ensure EMAIL_HOST/SMTP_HOST, EMAIL_USER/SMTP_EMAIL, and EMAIL_PASS/SMTP_PASSWORD are set.`);
        throw new Error(`SMTP Configuration Invalid. Missing credentials.`);
    }

    const smtpPort = parseInt(portVar, 10) || 587;
    console.log(`Sending email via ${host}:${smtpPort} (Secure: ${smtpPort === 465})`);

    const transporter = nodemailer.createTransport({
        host: host,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
            user: user,
            pass: password,
        },
    });

    const fromEmail = process.env.FROM_EMAIL || user;
    const fromName = process.env.FROM_NAME || "Ahroomi";

    const message = {
        from: `${fromName} <${fromEmail}>`,
        to: options.email,
        subject: options.subject,
        text: options.message,
        html: options.html,
    };

    const info = await transporter.sendMail(message);

    console.log('Message sent: %s', info.messageId);
};

module.exports = sendEmail;
