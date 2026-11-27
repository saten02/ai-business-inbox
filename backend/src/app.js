const express = require("express");

const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mongoSanitize = require("express-mongo-sanitize");

const authRoutes = require("./routes/auth.routes");
const customerRoutes = require("./routes/customer.routes");
const conversationRoutes = require("./routes/conversation.routes");
const productRoutes = require("./routes/product.routes");
const leadRoutes = require("./routes/lead.routes");
const quotationRoutes = require("./routes/quotation.routes");
const followUpRoutes = require("./routes/followUp.routes");
const notificationRoutes = require("./routes/notification.routes");
const auditRoutes = require("./routes/audit.routes");

const app = express();

const allowedOrigins = (
  process.env.CORS_ORIGIN || "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Security headers
app.use(helmet());

// CORS
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients (no Origin header) and configured frontends
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
  })
);

// Middleware
app.use(express.json({ limit: "100kb" }));

// Strip NoSQL operators from request payloads.
// Express 5 keeps req.query as a getter, so sanitize in place (do not reassign).
app.use((req, _res, next) => {
  if (req.body) {
    mongoSanitize.sanitize(req.body);
  }
  if (req.params) {
    mongoSanitize.sanitize(req.params);
  }
  if (req.query) {
    mongoSanitize.sanitize(req.query);
  }
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many auth attempts. Please try again later.",
  },
});

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many AI requests. Please try again later.",
  },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

// Auth
app.use("/api/auth", authLimiter, authRoutes);

// Customers
app.use("/api/customers", apiLimiter, customerRoutes);

// Products
app.use("/api/products", apiLimiter, productRoutes);

// Leads
app.use("/api/leads", apiLimiter, leadRoutes);

// Quotations
app.use("/api/quotations", apiLimiter, quotationRoutes);

// Follow-ups
app.use("/api/follow-ups", apiLimiter, followUpRoutes);

// Notifications
app.use("/api/notifications", apiLimiter, notificationRoutes);

// Audit logs
app.use("/api/audit-logs", apiLimiter, auditRoutes);

// Conversations (AI endpoints are under this router)
app.use(
  "/api/conversations",
  aiLimiter,
  conversationRoutes
);

// Health check
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "AI Business Inbox API is running",
  });
});

// 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Error handler (CORS and unexpected errors)
app.use((err, req, res, next) => {
  if (err?.message === "Not allowed by CORS") {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed",
    });
  }

  console.error("Unhandled error:", err.message);

  return res.status(500).json({
    success: false,
    message: "Server error",
  });
});

module.exports = app;