const nodemailer = require("nodemailer");

class EmailService {
    constructor() {

        this.simulateEmail =
            process.env.NODE_ENV === "development" &&
            process.env.SIMULATE_EMAIL === "true";

        if (this.simulateEmail) {
            console.log("📩 Email simulation enabled — no real emails will be sent.");
            return;
        }

        if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            console.warn("⚠️  Email configuration incomplete - emails will not be sent");
            this.transporter = null;
            return;
        }

        this.transporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port: Number(process.env.EMAIL_PORT),
            secure: true,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },

        });

        // VERIFY SMTP CONNECTION
        this.transporter.verify((error, success) => {
            if (error) {
                console.error("❌ SMTP Verification Failed:", error.message);
                console.error("🔧 Please check your email configuration in .env file");
                console.error("📘 Make sure you're using a Zoho App Password, not your regular password");
            } else {
                console.log("✅ SMTP Server is ready to send emails.");
            }
        });
    }

    // SEND OTP EMAIL
    async sendOtp(email, otp) {
        if (this.simulateEmail) {
            console.log(`SIMULATED OTP: ${otp} → ${email}`);
            return { success: true, messageId: "simulated-message-id" };
        }

        if (!this.transporter) {
            console.warn("📧 Email transporter not configured - skipping email send");
            return { success: false, error: "Email transporter not configured" };
        }

        const mailOptions = {
            from: `"Aashdit Admin" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: "Admin Login OTP",
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px;">
                    <h2 style="color:#222;">Admin Login OTP</h2>
                    <p>Your OTP for admin login is:</p>
                    <div style="padding:15px;background:#eee;border-radius:8px;text-align:center;">
                        <h1 style="color:#e67e22;letter-spacing:4px;">${otp}</h1>
                    </div>
                    <p>Valid for 5 minutes. Do not share this code.</p>
                    <hr />
                    <small style="color:#777;">Automated email — please do not reply.</small>
                </div>
            `
        };

        try {
            console.log("📨 Sending OTP email to:", email);

            const info = await this.transporter.sendMail(mailOptions);

            console.log("✅ Email sent successfully:", info.messageId);

            return { success: true, messageId: info.messageId };

        } catch (error) {
            console.error("❌ Email Error:", error.message);

            if (error.response) console.error("SMTP Response:", error.response);
            if (error.code) console.error("SMTP Code:", error.code);

            let errorMessage = error.message;
            if (error.code === 'EAUTH' || error.message.includes('BadCredentials')) {
                errorMessage = "Email authentication failed. Please ensure you're using an App Password, not your regular password, and that 2-Factor Authentication is enabled for your email account.";
            }

            return { success: false, error: errorMessage };
        }
    }

    // SEND STOCK ALERT EMAIL
    async sendStockAlert(emails, data) {
        if (this.simulateEmail) {
            console.log(`[SIMULATION] Stock Alert (${data.alertType}) for ${data.productName} sent to:`, emails);
            return { success: true, messageId: "simulated-stock-alert" };
        }

        if (!this.transporter) {
            console.warn("📧 Email transporter not configured - skipping stock alert");
            return { success: false, error: "Email transporter not configured" };
        }

        const isOutOfStock = data.alertType === 'OUT_OF_STOCK';
        const alertColor = isOutOfStock ? '#dc2626' : '#f59e0b'; // Red or Amber
        const alertTitle = isOutOfStock ? 'OUT OF STOCK' : 'LOW STOCK WARNING';
        const alertMessage = isOutOfStock
            ? 'This product has completely run out of stock. Immediate restocking is required.'
            : 'Inventory levels have dropped below the safety threshold. Please arrange for restocking.';

        // Modern, Clean, Responsive Email Template
        const htmlTemplate = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Stock Alert</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #f4f6f8; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
            
            <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #f4f6f8; padding: 40px 0;">
                <tr>
                    <td align="center">
                        
                        <!-- Main Card -->
                        <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); overflow: hidden;">
                            
                            <!-- Header Status Bar -->
                            <tr>
                                <td style="background-color: ${alertColor}; padding: 16px; text-align: center;">
                                    <h2 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase;">
                                        ⚠️ ${alertTitle}
                                    </h2>
                                </td>
                            </tr>

                            <!-- Content Area -->
                            <tr>
                                <td style="padding: 40px 40px 20px 40px;">
                                    
                                    <!-- Product Title -->
                                    <h1 style="margin: 0 0 10px 0; color: #111827; font-size: 24px; font-weight: 800; line-height: 1.3;">
                                        ${data.productName}
                                    </h1>
                                    <p style="margin: 0 0 30px 0; color: #6b7280; font-size: 16px; line-height: 1.5;">
                                        ${alertMessage}
                                    </p>

                                    <!-- Data Grid -->
                                    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb; overflow: hidden;">
                                        <tr>
                                            <td style="padding: 16px; border-bottom: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb; width: 50%;">
                                                <p style="margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase; color: #6b7280; font-weight: 600;">SKU</p>
                                                <p style="margin: 0; font-size: 16px; font-weight: 500; color: #111827;">${data.sku}</p>
                                            </td>
                                            <td style="padding: 16px; border-bottom: 1px solid #e5e7eb; width: 50%;">
                                                <p style="margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase; color: #6b7280; font-weight: 600;">Size / Variant</p>
                                                <p style="margin: 0; font-size: 16px; font-weight: 500; color: #111827;">${data.size}</p>
                                            </td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 16px; border-right: 1px solid #e5e7eb; background-color: ${isOutOfStock ? '#fef2f2' : '#ffffff'};">
                                                <p style="margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase; color: #6b7280; font-weight: 600;">Current Stock</p>
                                                <p style="margin: 0; font-size: 24px; font-weight: 800; color: ${alertColor};">
                                                    ${data.currentStock}
                                                </p>
                                            </td>
                                            <td style="padding: 16px;">
                                                <p style="margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase; color: #6b7280; font-weight: 600;">Alert Threshold</p>
                                                <p style="margin: 0; font-size: 16px; font-weight: 500; color: #374151;">${data.threshold}</p>
                                            </td>
                                        </tr>
                                    </table>

                                </td>
                            </tr>

                            <!-- Action Button -->
                            <tr>
                                <td style="padding: 0 40px 40px 40px; text-align: center;">
                                    <a href="${process.env.ADMIN_URL || 'http://localhost:3000'}/admin/inventory/stock-list" style="display: inline-block; background-color: #111827; color: #ffffff; padding: 14px 32px; border-radius: 6px; text-decoration: none; font-weight: 600; font-size: 14px; transition: background-color 0.2s;">
                                        Manage Inventory &rarr;
                                    </a>
                                </td>
                            </tr>

                            <!-- Footer -->
                            <tr>
                                <td style="background-color: #f9fafb; padding: 20px; text-align: center; border-top: 1px solid #e5e7eb;">
                                    <p style="margin: 0; color: #9ca3af; font-size: 12px;">
                                        This is an automated alert from your Inventory Management System.
                                    </p>
                                </td>
                            </tr>

                        </table>
                        
                        <!-- Mini Footer Branding -->
                        <p style="margin-top: 24px; color: #9ca3af; font-size: 12px; text-align: center;">
                            &copy; ${new Date().getFullYear()} Ahroomi. All rights reserved.
                        </p>

                    </td>
                </tr>
            </table>
        </body>
        </html>
        `;

        try {
            console.log(`📨 Sending Stock Alert for ${data.sku} to admins...`);

            // Handle single email or array of emails
            const recipient = Array.isArray(emails) ? emails.join(',') : emails;

            const info = await this.transporter.sendMail({
                from: `"Stock Alert System" <${process.env.EMAIL_USER}>`,
                to: recipient,
                subject: `${isOutOfStock ? '🚨 OUT OF STOCK' : '⚠️ LOW STOCK'}: ${data.productName} (${data.sku})`,
                html: htmlTemplate,
            });

            console.log("✅ Stock Alert sent successfully:", info.messageId);
            return { success: true, messageId: info.messageId };

        } catch (error) {
            console.error("❌ Stock Alert Email Error:", error.message);
            return { success: false, error: error.message };
        }
    }

    // SEND ORDER STATUS UPDATE EMAIL
    async sendOrderStatus(email, order) {
        if (this.simulateEmail) {
            console.log(`[SIMULATION] Order Status Update (${order.order_status}) for #${order.order_number} to:`, email);
            return { success: true, messageId: "simulated-order-status" };
        }

        if (!this.transporter) {
            console.warn("📧 Email transporter not configured - skipping order status email");
            return { success: false, error: "Email transporter not configured" };
        }

        const colors = {
            'confirmed': '#3b82f6',
            'accepted': '#3b82f6',
            'shipped': '#8b5cf6',
            'delivered': '#10b981',
            'cancelled': '#ef4444'
        };
        const color = colors[order.order_status] || '#6b7280';
        const formattedStatus = order.order_status.toUpperCase().replace('_', ' ');

        const htmlTemplate = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
                <h2 style="color: ${color};">Order Update: ${formattedStatus}</h2>
                <p>Hello,</p>
                <p>Your order <strong>#${order.order_number}</strong> status has been updated to:</p>
                <div style="padding: 15px; background-color: ${color}15; border-left: 4px solid ${color}; margin: 20px 0;">
                    <h3 style="margin: 0; color: ${color};">${formattedStatus}</h3>
                    <p style="margin: 5px 0 0 0; font-size: 14px;">${new Date().toLocaleString()}</p>
                </div>
                <p>You can track your order status in your profile.</p>
                <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/profile?tab=orders" style="display: inline-block; padding: 10px 20px; background-color: #22a6dd; color: white; text-decoration: none; border-radius: 5px;">View Order</a>
            </div>
        `;

        try {
            const info = await this.transporter.sendMail({
                from: `"Ahroomi Orders" <${process.env.EMAIL_USER}>`,
                to: email,
                subject: `Order Update #${order.order_number}: ${formattedStatus}`,
                html: htmlTemplate
            });
            console.log("✅ Order Status Email sent:", info.messageId);
            return { success: true, messageId: info.messageId };
        } catch (error) {
            console.error("❌ Order Email Error:", error.message);
            return { success: false, error: error.message };
        }
    }
    // SEND CONTACT FORM EMAIL
    async sendContactFormEmail(data) {
        if (this.simulateEmail) {
            console.log(`[SIMULATION] Contact Form from ${data.email} sent to admin`);
            return { success: true, messageId: "simulated-contact-form" };
        }

        if (!this.transporter) {
            console.warn("📧 Email transporter not configured - skipping contact form email");
            return { success: false, error: "Email transporter not configured" };
        }

        const adminEmail = "ajay.manasingh@aashdit.com";

        const htmlTemplate = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
                <div style="background-color: #22a6dd; padding: 20px; text-align: center;">
                    <h2 style="color: #ffffff; margin: 0;">New Contact Inquiry</h2>
                </div>
                <div style="padding: 20px;">
                    <p style="font-size: 16px;">Hello Admin,</p>
                    <p>You have received a new message from the website contact form.</p>
                    
                    <div style="background-color: #f9f9f9; padding: 15px; border-radius: 5px; margin: 20px 0;">
                        <p><strong>Name:</strong> ${data.name}</p>
                        <p><strong>Email:</strong> ${data.email}</p>
                        <p><strong>Phone:</strong> ${data.phone}</p>
                        <p><strong>Message:</strong></p>
                        <p style="background-color: #ffffff; padding: 10px; border: 1px solid #eee; border-radius: 3px;">
                            ${data.message}
                        </p>
                    </div>

                    <p style="color: #777; font-size: 12px; margin-top: 30px; text-align: center;">
                        This email was sent from the Ahroomi Contact Form.
                    </p>
                </div>
            </div>
        `;

        try {
            const info = await this.transporter.sendMail({
                from: `"Ahroomi Contact" <${process.env.EMAIL_USER}>`,
                to: adminEmail,
                subject: `New Contact Inquiry from ${data.name}`,
                html: htmlTemplate,
                replyTo: data.email
            });
            console.log("✅ Contact Form Email sent:", info.messageId);
            return { success: true, messageId: info.messageId };
        } catch (error) {
            console.error("❌ Contact Email Error:", error.message);
            return { success: false, error: error.message };
        }
    }

    // SEND ORDER CONFIRMATION EMAIL
    async sendOrderConfirmation(email, order, items = []) {
        if (this.simulateEmail) {
            console.log(`[SIMULATION] Order Confirmation for #${order.order_number} to:`, email);
            return { success: true, messageId: "simulated-order-confirmation" };
        }

        if (!this.transporter) {
            console.warn("📧 Email transporter not configured - skipping order confirmation email");
            return { success: false, error: "Email transporter not configured" };
        }

        const itemsHtml = items.map(item => `
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #eee;">${item.productName || 'Product'}</td>
                <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
                <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">₹${Number(item.price).toFixed(2)}</td>
            </tr>
        `).join('');

        const htmlTemplate = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden;">
                <div style="background-color: #22a6dd; padding: 30px; text-align: center; color: white;">
                    <h1 style="margin: 0; font-size: 24px;">Order Confirmed!</h1>
                    <p style="margin: 10px 0 0 0; opacity: 0.9;">Thank you for shopping with Ahroomi</p>
                </div>
                <div style="padding: 30px;">
                    <div style="margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px dashed #eee;">
                        <h3 style="margin: 0 0 10px 0;">Order Details</h3>
                        <p style="margin: 5px 0;"><strong>Order ID:</strong> #${order.order_number}</p>
                        <p style="margin: 5px 0;"><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
                        <p style="margin: 5px 0;"><strong>Total Amount:</strong> ₹${Number(order.total_amount).toFixed(2)}</p>
                    </div>

                    <table width="100%" style="border-collapse: collapse; margin-bottom: 30px;">
                        <thead>
                            <tr style="background-color: #f8f8f8;">
                                <th style="padding: 10px; text-align: left; font-size: 14px;">Item</th>
                                <th style="padding: 10px; text-align: center; font-size: 14px;">Qty</th>
                                <th style="padding: 10px; text-align: right; font-size: 14px;">Price</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemsHtml}
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colspan="2" style="padding: 15px 10px; text-align: right; font-weight: bold;">Grand Total</td>
                                <td style="padding: 15px 10px; text-align: right; font-weight: bold; color: #22a6dd; font-size: 18px;">₹${Number(order.total_amount).toFixed(2)}</td>
                            </tr>
                        </tfoot>
                    </table>

                    <div style="text-align: center;">
                        <p style="margin-bottom: 20px; font-size: 14px; color: #666;">You can track your order status in your account dashboard.</p>
                        <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/profile?tab=orders" style="display: inline-block; padding: 12px 30px; background-color: #22a6dd; color: white; text-decoration: none; border-radius: 8px; font-weight: bold;">Track My Order</a>
                    </div>
                </div>
                <div style="background-color: #f8f8f8; padding: 20px; text-align: center; font-size: 12px; color: #999;">
                    <p>&copy; ${new Date().getFullYear()} Ahroomi. All rights reserved.</p>
                </div>
            </div>
        `;

        try {
            const info = await this.transporter.sendMail({
                from: `"Ahroomi Orders" <${process.env.EMAIL_USER}>`,
                to: email,
                subject: `Order Confirmation #${order.order_number}`,
                html: htmlTemplate
            });
            console.log("✅ Order Confirmation Email sent:", info.messageId);
            return { success: true, messageId: info.messageId };
        } catch (error) {
            console.error("❌ Confirmation Email Error:", error.message);
            return { success: false, error: error.message };
        }
    }

    // SEND NEWSLETTER SUBSCRIPTION EMAIL
    async sendNewsletterSubscriptionEmail(email) {
        if (this.simulateEmail) {
            return { success: true, messageId: "simulated-newsletter" };
        }

        if (!this.transporter) {
            return { success: false, error: "Email transporter not configured" };
        }

        const adminEmail = "ajay.manasingh@aashdit.com";

        const htmlTemplate = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
                <div style="background-color: #22a6dd; padding: 20px; text-align: center;">
                    <h2 style="color: #ffffff; margin: 0;">New Newsletter Subscription</h2>
                </div>
                <div style="padding: 20px;">
                    <p style="font-size: 16px;">Hello Admin,</p>
                    <p>A new user has subscribed to the newsletter.</p>
                    
                    <div style="background-color: #f9f9f9; padding: 15px; border-radius: 5px; margin: 20px 0;">
                        <p><strong>Subscriber Email:</strong> <span style="color: #22a6dd; font-weight: bold;">${email}</span></p>
                    </div>

                    <p style="color: #777; font-size: 12px; margin-top: 30px; text-align: center;">
                        This email was sent from the Ahroomi Newsletter Widget.
                    </p>
                </div>
            </div>
        `;

        try {
            const info = await this.transporter.sendMail({
                from: `"Ahroomi Newsletter" <${process.env.EMAIL_USER}>`,
                to: adminEmail,
                subject: `New Newsletter Subscriber: ${email}`,
                html: htmlTemplate,
                replyTo: email
            });
            console.log("✅ Newsletter Email sent:", info.messageId);
            return { success: true, messageId: info.messageId };
        } catch (error) {
            console.error("❌ Newsletter Email Error:", error.message);
            return { success: false, error: error.message };
        }
    }

    // SEND RETURN REQUEST SUBMITTED EMAIL
    async sendReturnRequestSubmitted(email, returnRequest, order) {
        if (this.simulateEmail) {
            console.log(`[SIMULATION] Return Request Submitted for #${order.order_number} to:`, email);
            return { success: true, messageId: "simulated-return-submitted" };
        }

        if (!this.transporter) return { success: false, error: "Email transporter not configured" };

        const htmlTemplate = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden;">
                <div style="background-color: #004A73; padding: 30px; text-align: center; color: white;">
                    <h1 style="margin: 0; font-size: 24px;">Return Request Received</h1>
                    <p style="margin: 10px 0 0 0; opacity: 0.9;">We are reviewing your request</p>
                </div>
                <div style="padding: 30px;">
                    <p>Hello,</p>
                    <p>We have received your return request for order <strong>#${order.order_number}</strong>.</p>
                    
                    <div style="background-color: #f9fafb; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #eee;">
                        <p style="margin: 0 0 10px 0;"><strong>Reason:</strong> ${returnRequest.reason}</p>
                        <p style="margin: 0;"><strong>Comments:</strong> ${returnRequest.comments || 'No additional comments.'}</p>
                    </div>

                    <p>Our team will review your request and get back to you shortly. You can track the status in your profile.</p>
                </div>
                <div style="background-color: #f8f8f8; padding: 20px; text-align: center; font-size: 12px; color: #999;">
                    <p>&copy; ${new Date().getFullYear()} Ahroomi. All rights reserved.</p>
                </div>
            </div>
        `;

        try {
            const info = await this.transporter.sendMail({
                from: `"Ahroomi Returns" <${process.env.EMAIL_USER}>`,
                to: email,
                subject: `Return Request Received #${order.order_number}`,
                html: htmlTemplate
            });
            return { success: true, messageId: info.messageId };
        } catch (error) {
            console.error("❌ Return Submission Email Error:", error.message);
            return { success: false, error: error.message };
        }
    }

    // SEND RETURN STATUS UPDATE EMAIL
    async sendReturnStatusUpdate(email, returnRequest, order) {
        if (this.simulateEmail) {
            console.log(`[SIMULATION] Return Status Update (${returnRequest.status}) for #${order.order_number} to:`, email);
            return { success: true, messageId: "simulated-return-status" };
        }

        if (!this.transporter) return { success: false, error: "Email transporter not configured" };

        const colors = {
            'pending': '#f59e0b',
            'approved': '#3b82f6',
            'rejected': '#ef4444',
            'completed': '#10b981'
        };
        const color = colors[returnRequest.status] || '#6b7280';
        const formattedStatus = returnRequest.status.toUpperCase();

        const htmlTemplate = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden;">
                <div style="background-color: ${color}; padding: 30px; text-align: center; color: white;">
                    <h1 style="margin: 0; font-size: 24px;">Return Request Update</h1>
                    <p style="margin: 10px 0 0 0; opacity: 0.9;">Status: ${formattedStatus}</p>
                </div>
                <div style="padding: 30px;">
                    <p>Hello,</p>
                    <p>Your return request for order <strong>#${order.order_number}</strong> has been updated.</p>
                    
                    <div style="padding: 15px; background-color: ${color}15; border-left: 4px solid ${color}; margin: 20px 0;">
                        <h3 style="margin: 0; color: ${color};">${formattedStatus}</h3>
                        <p style="margin: 5px 0 0 0; font-size: 14px;">Reason: ${returnRequest.reason}</p>
                    </div>

                    <div style="text-align: center; margin-top: 30px;">
                        <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/profile?tab=orders" style="display: inline-block; padding: 12px 30px; background-color: #004A73; color: white; text-decoration: none; border-radius: 8px; font-weight: bold;">View My Returns</a>
                    </div>
                </div>
                <div style="background-color: #f8f8f8; padding: 20px; text-align: center; font-size: 12px; color: #999;">
                    <p>&copy; ${new Date().getFullYear()} Ahroomi. All rights reserved.</p>
                </div>
            </div>
        `;

        try {
            const info = await this.transporter.sendMail({
                from: `"Ahroomi Returns" <${process.env.EMAIL_USER}>`,
                to: email,
                subject: `Return Request Updated #${order.order_number}: ${formattedStatus}`,
                html: htmlTemplate
            });
            return { success: true, messageId: info.messageId };
        } catch (error) {
            console.error("❌ Return Status Email Error:", error.message);
            return { success: false, error: error.message };
        }
    }
}

module.exports = new EmailService();