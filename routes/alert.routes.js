import express from "express";
import { sendSos, getLocation, acceptEmergency, resolveEmergency,getAlertById } from "../controllers/alert.controller.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

/*
  WHY no protect on POST / and GET /?
  - Victims don't have accounts — they must be able to send SOS without logging in
  - GET / is used by the dashboard which is already behind a login on the frontend
    (we'll add protect here too once frontend sends the token)

  WHY protect on accept and resolve?
  - Only authenticated rescuers should be able to act on emergencies
  - req.user._id is needed to track who accepted/resolved
*/

// Public — no auth needed
router.post("/", sendSos);
router.get("/", getLocation);
router.get("/:id", getAlertById);
// Protected — rescuer must be logged in
router.patch("/:id/accept", protect, acceptEmergency);
router.patch("/:id/resolve", protect, resolveEmergency);

/*
  WHY PATCH and not POST or PUT?
  - POST   → create a new resource
  - PUT    → replace entire resource
  - PATCH  → partially update a resource ✅ (we're only changing status + a few fields)
  This follows REST conventions properly
*/

export default router;