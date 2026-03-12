import express from "express";
import { register, login, getMe } from "../controllers/auth.controller.js";
import { protect } from "../middleware/auth.middleware.js";

/*
  WHY separate router file instead of defining routes in server.js?
  - server.js stays clean — only concerns itself with app setup
  - This file owns everything auth-related
  - Easy to add rate limiting specifically to auth routes (e.g. limit login attempts)
*/

const router = express.Router();

// Public routes — no token needed
router.post("/register", register);
router.post("/login", login);

// Protected route — token required
// WHY have /me? Frontend calls this on app load to validate token + get fresh user data
router.get("/me", protect, getMe);

export default router;