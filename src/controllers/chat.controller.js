const { ProductSql: Product } = require("../models/sql");
const { sequelize } = require("../config/sequelize");

// In-memory static chatbot Q&A data fallback
const chatbotRules = [
    {
        keyword: "return",
        responses: ["We offer a 30-day return policy for unopened products in original packaging. Contact our customer service team for assistance with returns or exchanges."],
        category: "policy"
    },
    {
        keyword: "policy",
        responses: ["We offer a 30-day return policy for unopened products in original packaging."],
        category: "policy"
    },
    {
        keyword: "discount",
        responses: ["Yes! Sign up for our newsletter for 15% off your first order. We also have seasonal promotions and a loyalty program with points on every purchase."],
        category: "general"
    },
    {
        keyword: "sale",
        responses: ["Check out our website for the latest sales and exclusive offers!"],
        category: "general"
    },
    {
        keyword: "offer",
        responses: ["We have great offers available! 15% off for new subscribers."],
        category: "general"
    },
    {
        keyword: "track",
        responses: ["Track your order using the number sent to your email or log into your account and visit 'My Orders' for real-time updates on your fragrance delivery."],
        category: "support"
    },
    {
        keyword: "order",
        responses: ["You can view your order status in your account dashboard."],
        category: "support"
    },
    {
        keyword: "contact",
        responses: ["Reach us at support@ahroomi.com or call 1-800-FRAGRANCE (1-800-372-4726) Monday-Friday 9AM-6PM EST. We're here to help you find your perfect scent!"],
        category: "support"
    },
    {
        keyword: "support",
        responses: ["Our support team is available Mon-Fri 9AM-6PM EST at support@ahroomi.com."],
        category: "support"
    },
    {
        keyword: "hello",
        responses: [
            "Hello! How can I scent your day?",
            "Hi there! Welcome to Ahroomi.",
            "Greetings! Ready to explore some amazing fragrances?"
        ],
        category: "general"
    },
    {
        keyword: "hi",
        responses: ["Hi! How can I help you today?", "Hello! Welcome to the world of fragrance."],
        category: "general"
    }
];

exports.chat = async (req, res, next) => {
    try {
        const { message } = req.body;

        if (!message) {
            return res.status(200).json({
                response: "I'm sorry, I didn't quite catch that. Could you please repeat?",
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            });
        }

        const lowerMessage = message.toLowerCase();
        let responseText = "";

        // 1. Check for specific product/recommendation intent dynamically
        if (lowerMessage.includes("recommendation") || lowerMessage.includes("recommend") || lowerMessage.includes("suggest") || lowerMessage.includes("product")) {
            try {
                // Fetch random 3 active products from PostgreSQL
                const products = await Product.findAll({
                    where: { isActive: true, status: 'APPROVED' },
                    order: sequelize.random(),
                    limit: 3,
                    attributes: ['productName', 'shortDescription']
                });

                if (products.length > 0) {
                    const productList = products.map(p => p.productName).join(", ");
                    responseText = `Based on our collection, you might love these: ${productList}. Would you like to know more about any of them?`;
                } else {
                    responseText = "I'd love to suggest something, but I'm updating my catalog right now. Do you prefer floral or woody scents?";
                }

                return res.status(200).json({
                    response: responseText,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                });

            } catch (err) {
                console.error("Error fetching products from SQL:", err);
            }
        }

        // 2. Chatbot Search: Find a keyword match in static fallback list
        let matchedRule = null;

        for (const rule of chatbotRules) {
            if (lowerMessage.includes(rule.keyword)) {
                matchedRule = rule;
                break;
            }
        }

        if (matchedRule) {
            const responses = matchedRule.responses;
            responseText = responses[Math.floor(Math.random() * responses.length)];
        } else {
            // 3. Fallback / Default AI Personality
            const defaultResponses = [
                "That's interesting! Tell me more about what you're looking for.",
                "I'm still learning about the nuances of fragrance. Could you rephrase that?",
                "Our AHroomi collection helps you define your style. Are you looking for a gift or something for yourself?",
                "I can help with orders, returns, or finding the perfect scent. What do you need help with?"
            ];
            responseText = defaultResponses[Math.floor(Math.random() * defaultResponses.length)];
        }

        return res.status(200).json({
            response: responseText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });

    } catch (error) {
        next(error);
    }
};
