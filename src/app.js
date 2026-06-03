const crypto = require("crypto");
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    console.error("FATAL ERROR: JWT_SECRET environment variable is not defined in production.");
    process.exit(1);
  } else {
    console.warn("⚠️ WARNING: JWT_SECRET environment variable is not defined. Using a random temporary secret key for this session.");
    process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
  }
}

const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const path = require("path");
const cookieParser = require("cookie-parser");

const helmet = require("helmet");
const mongoSanitize = require("express-mongo-sanitize");
const xss = require("xss-clean");
const hpp = require("hpp");
const { limiter, authLimiter } = require("./middlewares/rateLimit.middleware");

const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const adminRoutes = require("./routes/admin.routes");
const cmsRoutes = require("./routes/cms.routes");
const paymentRoutes = require("./routes/payment.routes");
const encryptionRoutes = require("./routes/encryption.routes");
const protectedRoutes = require("./routes/protected.routes");
const sampleSecureRoutes = require("./routes/sample-secure.routes");
const categoryRoutes = require("./routes/category.routes");
const menuRoutes = require("./routes/menu.routes");
const productRoutes = require("./routes/product.routes");
const priceRoutes = require("./routes/price.routes");
const userManagementRoutes = require("./routes/user.management.routes");
const notificationRoutes = require("./routes/notification.routes");
const hsnRoutes = require("./routes/hsn.routes");
const couponRoutes = require("./routes/coupon.routes");
const stockRoutes = require("./routes/stock.routes");
const chatRoutes = require("./routes/chat.routes");
const pincodeRoutes = require("./routes/pincode.routes");
const authSqlRoutes = require("./routes/authSql.routes");
const userSqlRoutes = require("./routes/userSql.routes");
const cartRoutes = require("./routes/cart.routes");
const wishlistRoutes = require("./routes/wishlist.routes");
const orderRoutes = require("./routes/order.routes");

const errorMiddleware = require("./middlewares/error.middleware");
const decryptPayload = require("./middlewares/decryption.middleware");

const app = express();

// CORS - Must be first to handle preflight requests
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true
}));

// Add CORS headers specifically for static files
// Add CORS headers specifically for static files
app.use(["/uploads", "/product-upload", "/reviews-upload", "/banner-upload", "/cms-upload"], (req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET");
  res.header("Cross-Origin-Resource-Policy", "cross-origin");
  next();
});

// Serve static files BEFORE helmet to avoid CORS issues
const staticOptions = {
  setHeaders: (res, path, stat) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Cross-Origin-Resource-Policy", "cross-origin");
  }
};

app.use("/uploads", express.static(path.join(__dirname, "../category-upload"), staticOptions));
app.use("/product-upload", express.static(path.join(__dirname, "../product-upload"), staticOptions));
app.use("/reviews-upload", express.static(path.join(__dirname, "../reviews-upload"), staticOptions));
app.use("/banner-upload", express.static(path.join(__dirname, "../banner-upload"), staticOptions));
app.use("/cms-upload", express.static(path.join(__dirname, "../cms-upload"), staticOptions));

// Security Headers - Configure helmet to allow cross-origin images
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", process.env.FRONTEND_URL || "http://localhost:3000", "https://*.googleapis.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "*"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    }
  }
}));

// Rate Limiting
app.use(limiter);

// Body Parser
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Data Sanitization against NoSQL Query Injection
// app.use(mongoSanitize());

// Data Sanitization against XSS (Disabled due to compatibility issues with encrypted payloads)
// app.use(xss());

// Prevent Parameter Pollution
// app.use(hpp());

app.use(morgan("dev"));

app.use(decryptPayload);

// Restrict HTTP Methods
app.use((req, res, next) => {
  // Prevent Host Header Injection / Host Header Attacks
  if (req.headers.host && !/^[a-zA-Z0-9.-]+(:\d+)?$/.test(req.headers.host)) {
    return res.status(400).json({
      success: false,
      message: "Invalid Host header format."
    });
  }

  const allowedMethods = ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"];
  if (!allowedMethods.includes(req.method)) {
    return res.status(405).json({
      success: false,
      message: `Method ${req.method} is not allowed.`
    });
  }
  next();
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/cms", cmsRoutes);
app.use("/api/banners", require("./routes/banner.routes"));
app.use("/api/payment", paymentRoutes);
app.use("/api/encryption", encryptionRoutes);
app.use("/api/protected", protectedRoutes);
app.use("/api/secure", sampleSecureRoutes);
app.use("/api/category", categoryRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/product", productRoutes);
app.use("/api/price", priceRoutes);
app.use("/api/user-management", userManagementRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/hsn", hsnRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/stock", stockRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/pincode", pincodeRoutes);
app.use("/api/auth-sql", authLimiter, authSqlRoutes);
app.use("/api/user-sql", userSqlRoutes);
app.use("/api/ai", require("./routes/ai.routes"));
app.use("/api/delivery-methods", require("./routes/deliveryMethod.routes"));
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/reviews", require("./routes/review.routes"));
app.use("/api/contact", require("./routes/contact.routes"));
app.use("/api/returns", require("./routes/return.routes"));

app.get("/", (req, res) => {
  res.status(200).json({ message: "Backend API is running... 🚀" });
});

app.use(errorMiddleware);

module.exports = app;