const jwt = require("jsonwebtoken");
const UserSql = require("../models/sql/User");

const protect = async (req, res, next) => {
    try {
        let token;

        if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
            token = req.headers.authorization.split(" ")[1];
        } else if (req.cookies && (req.cookies.userToken || req.cookies.accessToken)) {
            token = req.cookies.userToken || req.cookies.accessToken;
        }

        // Check header also for plain token if not bearer?
        if (!token && req.headers['x-access-token']) {
            token = req.headers['x-access-token'];
        }

        if (!token) {
            return res.status(401).json({ success: false, message: "Not authorized, no token" });
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');

            let user = null;
            
            // If the ID looks like a numeric SQL ID or is valid, query SQL
            if (decoded.id) {
                user = await UserSql.findByPk(decoded.id);
            }
            
            if (!user) {
                return res.status(401).json({ success: false, message: "Not authorized, user not found" });
            }

            const active = user.is_active !== undefined ? user.is_active : user.isActive;
            if (active === false) {
                return res.status(401).json({ success: false, message: "User is not active" });
            }

            req.user = user;
            next();
        } catch (error) {
            console.error('JWT Verify Error:', error.message, 'Token:', token ? token.substring(0, 10) + '...' : 'none');
            return res.status(401).json({ success: false, message: "Not authorized, token failed", debug: error.message });
        }
    } catch (error) {
        console.error("Auth Middleware Error:", error);
        res.status(500).json({ success: false, message: "Server Error" });
    }
};

module.exports = { protect };
