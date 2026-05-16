const express    = require("express");
const cors       = require("cors");
const dotenv     = require("dotenv");
const path       = require("path");
const http       = require("http");

const connectDB          = require("./config/db");
const { connectRedis }   = require("./config/redis");
const logger             = require("./utils/logger");
const errorHandler       = require("./middleware/errorHandler");

dotenv.config();

const app    = express();
const server = http.createServer(app);

// ── Socket.IO (optional real-time traces) ─────────────────────────────────────
let io;
try {
  const { Server } = require("socket.io");
  io = new Server(server, {
    cors: {
      origin: [
        "http://localhost:5173",  // Vite dev server
        "http://localhost:4173",  // Vite preview
        process.env.FRONTEND_URL || "",
      ].filter(Boolean),
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    logger.info(`[Socket.IO] Client connected: ${socket.id}`);
    socket.on("disconnect", () => {
      logger.info(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });

  // Expose io globally so agents/jobs can emit traces
  global.io = io;
  logger.info("[Socket.IO] Real-time trace server ready");
} catch (err) {
  logger.warn("[Socket.IO] socket.io not installed — real-time traces disabled. Run: npm install socket.io");
}

// ── Database connections ──────────────────────────────────────────────────────
connectDB();
connectRedis(); // Optional — Redis features degrade gracefully

// ── Middlewares ────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://localhost:4173",
      process.env.FRONTEND_URL || "",
    ].filter(Boolean),
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// HTTP request logger
app.use((req, res, next) => {
  logger.http(`${req.method} ${req.originalUrl}`);
  next();
});

// ── Static file serving (generated PDFs) ──────────────────────────────────────
app.use(
  "/api/proposals/pdf",
  express.static(path.join(__dirname, "generated/pdfs"))
);

// ── Health & status routes ─────────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "FundForge AI Backend is running",
    version: "1.0.0",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success:   true,
    message:   "Server is healthy",
    uptime:    process.uptime(),
    timestamp: new Date().toISOString(),
    env:       process.env.NODE_ENV || "development",
    socketio:  !!io,
  });
});

// ── API Routes ─────────────────────────────────────────────────────────────────
app.use("/api/campaigns",  require("./routes/campaignRoutes"));
app.use("/api/sponsors",   require("./routes/sponsorRoutes"));
app.use("/api/proposals",  require("./routes/proposalRoutes"));
app.use("/api/emails",     require("./routes/emailRoutes"));
app.use("/api/webhooks",   require("./routes/webhookRoutes"));
app.use("/api/reports",    require("./routes/reportRoutes"));
app.use("/api/agents",     require("./routes/agentRoutes"));

// ── 404 handler ────────────────────────────────────────────────────────────────
app.use((req, res, next) => {
  const error = new Error(`Route not found — ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

// ── Global error handler ───────────────────────────────────────────────────────
app.use(errorHandler);

// ── Scheduled Jobs (node-cron) ─────────────────────────────────────────────────
const startScheduledJobs = () => {
  try {
    const cron = require("node-cron");

    // Follow-up emails — every day at 9:00 AM
    cron.schedule("0 9 * * *", async () => {
      logger.info("[Cron] Running followUpJob");
      const followUpJob = require("./jobs/followUpJob");
      await followUpJob().catch((e) => logger.error(`[Cron] followUpJob failed: ${e.message}`));
    });

    // Discover sponsors — every 6 hours
    cron.schedule("0 */6 * * *", async () => {
      logger.info("[Cron] Running discoverSponsorsJob");
      const discoverJob = require("./jobs/discoverSponsorsJob");
      await discoverJob().catch((e) => logger.error(`[Cron] discoverSponsorsJob failed: ${e.message}`));
    });

    // Score unscored sponsors — every 2 hours
    cron.schedule("0 */2 * * *", async () => {
      logger.info("[Cron] Running scoreSponsorsJob");
      const scoreJob = require("./jobs/scoreSponsorsJob");
      await scoreJob().catch((e) => logger.error(`[Cron] scoreSponsorsJob failed: ${e.message}`));
    });

    logger.info("[Cron] Scheduled jobs registered");
  } catch (err) {
    if (err.code === "MODULE_NOT_FOUND") {
      logger.warn("[Cron] node-cron not installed. Scheduled jobs disabled. Run: npm install node-cron");
    } else {
      logger.error(`[Cron] Failed to start scheduled jobs: ${err.message}`);
    }
  }
};

// ── Start server ───────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  logger.info(`FundForge AI server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || "development"}`);
  logger.info(`MongoDB: ${process.env.MONGO_URI ? "configured" : "MISSING — set MONGO_URI"}`);
  logger.info(`n8n Base URL: ${process.env.N8N_BASE_URL || "not configured (local agents will be used)"}`);
  logger.info(`Frontend CORS: http://localhost:5173`);

  if (process.env.ENABLE_CRON !== "false") {
    startScheduledJobs();
  }
});

module.exports = app;
