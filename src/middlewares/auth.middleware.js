const jwt = require("jsonwebtoken");
const UserSql = require("../models/sql/User");

const authenticate = async (req, res, next) => {
  try {
    const token = req.cookies.accessToken;

    if (!token) {
      return res.status(401).json({ 
        data: null,
        outcome: false,
        message: "Access denied. No token provided." 
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
    
    const user = await UserSql.findByPk(decoded.id);
    
    if (!user) {
      return res.status(401).json({ 
        data: null,
        outcome: false,
        message: "Invalid token." 
      });
    }

    // Check if user is active
    if (!user.is_active) {
      return res.status(401).json({ 
        data: null,
        outcome: false,
        message: "Account is deactivated. Please contact system administrator." 
      });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(400).json({ 
      data: null,
      outcome: false,
      message: "Invalid token." 
    });
  }
};

module.exports = authenticate;