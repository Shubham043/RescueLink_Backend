import express from "express";
import connectDB from "./config/db.js";
import AlertRoutes from "./routes/alert.routes.js";
import authRoutes from "./routes/auth.routes.js";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";
import { initSocket } from "./sockets/sockethandler.js";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import { errorHandler } from "./middleware/error.middleware.js";
import "dotenv/config";

// ─── ENV VALIDATION ───────────────────────────────────────────────────────────
/*
  WHY validate env variables at startup?
  - If JWT_SECRET is missing, auth silently breaks at runtime
  - Failing fast at startup is far better than mysterious 500s in production
*/
const requiredEnv = ["MONGO_URI", "JWT_SECRET"];
requiredEnv.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`❌ Missing required environment variable: ${key}`);
  }
});

const app = express();

// ─── CORE MIDDLEWARE ──────────────────────────────────────────────────────────
app.use(express.json());
app.use(helmet());    // Sets secure HTTP headers
app.use(morgan("dev")); // Request logging
app.use(compression()); // Gzip responses

// ─── CORS ─────────────────────────────────────────────────────────────────────
/*
  WHY define allowed origins from env?
  - Hardcoding URLs breaks when you deploy to a new domain
  - Set ALLOWED_ORIGINS="http://localhost:5173,https://rescue-link-three.vercel.app" in .env
*/
const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",") || [
  "http://localhost:5173",
  "https://rescue-link-three.vercel.app",
];

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    credentials: true,
  })
);

// ─── RATE LIMITING ────────────────────────────────────────────────────────────
const sosLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { success: false, message: "Too many SOS requests, please wait a moment." },
});

/*
  WHY a stricter limiter for auth routes?
  - Brute force attacks target login endpoints
  - 10 attempts per 15 minutes is generous for legitimate users, painful for attackers
*/
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: { success: false, message: "Too many login attempts, please try again later." },
});

// ─── SOCKET.IO ────────────────────────────────────────────────────────────────
const server = http.createServer(app);
initSocket(server);

// ─── ROUTES ───────────────────────────────────────────────────────────────────
app.use("/api/SOS", sosLimiter, AlertRoutes);
app.use("/api/auth", authLimiter, authRoutes);

// Health check
app.get("/", (req, res) => {
  res.json({ success: true, message: "RescueLink server is running 🚀" });
});

// ─── GLOBAL ERROR HANDLER ─────────────────────────────────────────────────────
/*
  WHY must this be LAST?
  - Express identifies error middleware by its 4 arguments (err, req, res, next)
  - It only catches errors if registered after all routes
*/
app.use(errorHandler);

// ─── START SERVER ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 8000;

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
  });
}).catch((err) => {
  console.error("❌ Database connection failed", err);
  process.exit(1); // WHY exit? A server with no DB is useless — fail loudly
});