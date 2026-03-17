import Alert from "../models/Alert.js";
import { getIO } from "../sockets/sockethandler.js";
import asyncHandler from "../utils/handler.js";
import Joi from "joi";
import mongoose from "mongoose";

// ─── HELPER ───────────────────────────────────────────────────────────────────
/*
  WHY validate MongoDB ID format before querying?
  - If someone sends /api/SOS/invalidid, mongoose.findById throws a CastError
  - We catch it early and return a clean 400 instead of a 500
*/
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// ─── SEND SOS ────────────────────────────────────────────────────────────────
export const sendSos = asyncHandler(async (req, res) => {
  const { phoneNumber, username, emergencyType, message, nearestLandmark, latitude, longitude } = req.body;

  const schema = Joi.object({
    phoneNumber: Joi.string()
      .pattern(/^[6-9]\d{9}$/)
      .required()
      .messages({
        "string.pattern.base": "Phone number must be a valid 10-digit Indian number",
      }),
    latitude: Joi.number().min(-90).max(90).required(),
    longitude: Joi.number().min(-180).max(180).required(),
  });

  const { error } = schema.validate({ phoneNumber, latitude, longitude });
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }

  const newAlert = new Alert({
    phoneNumber,
    username,
    emergencyType,
    message,
    nearestLandmark,
    location: {
      type: "Point",
      coordinates: [longitude, latitude],
    },
  });

  const savedAlert = await newAlert.save();

  const io = getIO();
  io.emit("newAlert", { newAlert: savedAlert });
  
  res.status(201).json({
    message: "Alert created successfully!",
    alert: savedAlert,
  });
});

// ─── GET ALL ALERTS ───────────────────────────────────────────────────────────
export const getLocation = asyncHandler(async (req, res) => {
  /*
    WHY only fetch active + acknowledged and not resolved?
    - Dashboard should show actionable emergencies only
    - Resolved alerts are historical data — separate endpoint for that
    - Reduces payload size sent to every rescuer
  */
  const alerts = await Alert.find({ status: { $in: ["active", "acknowledged"] } })
    .populate("acceptedBy", "username email phone")
    /*
      WHY populate here?
      - Dashboard can show "Accepted by: john_rescuer" instead of just an ID
      - We only select username, email, phone — not password
    */
    .sort({ timestamp: -1 }); // newest first

  res.status(200).json({
    success: true,
    count: alerts.length,
    data: alerts,
  });
});

export const getAlertById = asyncHandler(async (req, res) => {
  const { id } = req.params;
 
  if (!isValidObjectId(id)) {
    return res.status(400).json({ success: false, message: "Invalid alert ID" });
  }
 
  const alert = await Alert.findById(id)
    .populate("acceptedBy", "username email phone");
 
  if (!alert) {
    return res.status(404).json({ success: false, message: "Alert not found" });
  }
 
  res.status(200).json({ success: true, data: alert });
});

// ─── ACCEPT EMERGENCY ─────────────────────────────────────────────────────────
export const acceptEmergency = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Edge case 1: Invalid MongoDB ID format
  if (!isValidObjectId(id)) {
    return res.status(400).json({ success: false, message: "Invalid alert ID format" });
  }

  /*
    THE RACE CONDITION FIX — this is the most important part:

    findOneAndUpdate with { status: "active" } in the filter is ATOMIC.
    MongoDB locks this document for this operation at the DB level.

    What this means:
    - Rescuer A and B both send request at the exact same time
    - MongoDB processes them sequentially internally
    - First one: finds status="active" → updates → returns updated doc ✅
    - Second one: finds status="active" → NOT FOUND (already "acknowledged") → returns null
    - Second rescuer gets 409 Conflict

    WHY { new: true }?
    - Without it, MongoDB returns the OLD document (before update)
    - With it, we get the updated document back — we need it for the socket emit
  */
  const alert = await Alert.findOneAndUpdate(
    {
      _id: id,
      status: "active", // Edge case 2: already accepted — this condition fails → returns null
    },
    {
      status: "acknowledged",
      acceptedBy: req.user._id, // from JWT via auth middleware
      acceptedAt: new Date(),
    },
    { new: true }
  ).populate("acceptedBy", "username email phone");

  // Edge case 2 + 3: Alert not found OR already accepted/resolved
  if (!alert) {
    /*
      WHY check if it exists separately?
      - If null returned, it could mean:
        a) Alert doesn't exist at all → 404
        b) Alert exists but not "active" → 409
      - We check which case it is to give a useful error message
    */
    const existingAlert = await Alert.findById(id);

    if (!existingAlert) {
      return res.status(404).json({ success: false, message: "Emergency alert not found" });
    }

    if (existingAlert.status === "acknowledged") {
      return res.status(409).json({
        success: false,
        message: "This emergency has already been accepted by another rescuer",
      });
    }

    if (existingAlert.status === "resolved") {
      return res.status(400).json({
        success: false,
        message: "This emergency has already been resolved",
      });
    }
  }

  /*
    WHY emit socket event here?
    - Victim's tracking page is listening for "alertAccepted"
    - All other rescuers' dashboards need to know this is taken
    - Real-time update is the whole point of this app
  */
  const io = getIO();
 io.to(`alert:${alert._id}`).emit("alertAccepted", {    
  alertId: alert._id,
  acceptedBy: alert.acceptedBy,
  status: alert.status,
});
io.emit("alertStatusChanged", {                         
  alertId: alert._id,
  status: "acknowledged",
  acceptedBy: alert.acceptedBy,
});
  res.status(200).json({
    success: true,
    message: "Emergency accepted successfully",
    alert,
  });
});

// ─── RESOLVE EMERGENCY ────────────────────────────────────────────────────────
export const resolveEmergency = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Edge case 1: Invalid ID
  if (!isValidObjectId(id)) {
    return res.status(400).json({ success: false, message: "Invalid alert ID format" });
  }

  /*
    WHY only allow resolve if acceptedBy matches req.user._id?
    - Only the rescuer who accepted should be able to resolve it
    - Prevents another rescuer from closing someone else's emergency
    - Edge case 4: resolving someone else's emergency
  */
  const alert = await Alert.findOneAndUpdate(
    {
      _id: id,
      status: "acknowledged",       // Edge case 5: can't resolve what's not accepted
      acceptedBy: req.user._id,     // Edge case 4: only assigned rescuer can resolve
    },
    {
      status: "resolved",
      resolvedAt: new Date(),
    },
    { new: true }
  );

  if (!alert) {
    const existingAlert = await Alert.findById(id);

    if (!existingAlert) {
      return res.status(404).json({ success: false, message: "Emergency alert not found" });
    }

    if (existingAlert.status === "active") {
      return res.status(400).json({
        success: false,
        message: "Cannot resolve an emergency that hasn't been accepted yet",
        // Edge case 5: resolve before accept
      });
    }

    if (existingAlert.status === "resolved") {
      return res.status(400).json({
        success: false,
        message: "This emergency is already resolved",
      });
    }

    // Edge case 4: different rescuer trying to resolve
    if (existingAlert.acceptedBy?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You can only resolve emergencies that you accepted",
      });
    }
  }

  const io = getIO();
   io.to(`alert:${alert._id}`).emit("alertResolved", {    // victim's tracking page
  alertId: alert._id,
  resolvedAt: alert.resolvedAt,
});
io.emit("alertStatusChanged", {                         // all rescuer dashboards
  alertId: alert._id,
  status: "resolved",
});

  res.status(200).json({
    success: true,
    message: "Emergency resolved successfully",
    alert,
  });
});