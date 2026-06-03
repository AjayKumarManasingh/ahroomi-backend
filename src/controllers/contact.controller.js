const emailService = require('../services/email.service');

const submitContactForm = async (req, res) => {
    try {
        const { name, email, phone, message } = req.body;

        if (!name || !email || !message) {
            return res.status(400).json({
                success: false,
                message: "Name, email, and message are required fields."
            });
        }

        // Send email using email service
        const emailResult = await emailService.sendContactFormEmail({ name, email, phone, message });

        if (emailResult.success) {
            return res.status(200).json({
                success: true,
                message: "Thank you! Your message has been sent successfully."
            });
        } else {
            return res.status(500).json({
                success: false,
                message: "Failed to send email. Please try again later.",
                error: emailResult.error
            });
        }

    } catch (error) {
        console.error("Contact Form Error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error.",
            error: error.message
        });
    }
};

const subscribeNewsletter = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: "Email is required."
            });
        }

        const emailRegex = /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        // Send email using email service
        const emailResult = await emailService.sendNewsletterSubscriptionEmail(email);

        if (emailResult.success) {
            return res.status(200).json({
                success: true,
                message: "Thank you for subscribing to our newsletter!"
            });
        } else {
            return res.status(500).json({
                success: false,
                message: "Failed to subscribe. Please try again later.",
                error: emailResult.error
            });
        }

    } catch (error) {
        console.error("Newsletter Subscription Error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error.",
            error: error.message
        });
    }
};

module.exports = {
    submitContactForm,
    subscribeNewsletter
};
