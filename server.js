import express from "express";
import connectDB from "./Database/db.js";
import AlertRoutes from "./routes/Alert.js";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";
import { initSocket } from "./sockets/sockethandler.js";
import rateLimit from 'express-rate-limit';
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";

const app = express();
app.use(express.json());
app.use(helmet());
app.use(morgan("dev"));
app.use(compression());
const sosLimiter = rateLimit({
  windowMs: 60 * 1000, 
  max: 5,             
  message: "Too many SOS requests, please wait a bit."
});

// app.use(globalLimiter);

const server = http.createServer(app);

initSocket(server);

app.use(cors({
  origin: [
    "http://localhost:5173",                 
    "https://rescue-link-three.vercel.app"  
  ],
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true
}));

const PORT = 8000;

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
  });
}).catch((err) => {
  console.error("❌ Database connection failed", err);
});

// Routes
app.use("/api",sosLimiter, AlertRoutes);

// Test route
app.get("/", (req, res) => {
  console.log("server is running");
  res.json({ message: "oh yes, server is running 🚀" });
});
