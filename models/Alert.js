import { Schema } from "mongoose";
import mongoose from "mongoose";

const alertSchema = new Schema({
  phoneNumber: {
    type: String,
    required: true,
  },
  username: {
    type: String,
    required: false,
  },

  emergencyType: {
    type: String,
    required: true,
    enum: ["fire", "medical", "accident", "crime", "landslide", "Flood", "other"],
  },
  message: {
    type: String,
    required: false,
  },
  nearestLandmark: {
    type: String,
    required: true,
  },
 //Critical Geospatial points
  location: {
    type: {
      type: String,
      enum: ["Point"],
      required: true,
      default: "Point",
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
    },
  },

  status: {
    type: String,
    enum: ["active", "acknowledged", "resolved"],
    default: "active",
    /*
      WHY 3 statuses?
      - "active"       → just created, no rescuer assigned yet
      - "acknowledged" → a rescuer accepted, heading there
      - "resolved"     → emergency handled, closed
      This gives the victim clear feedback on what's happening
    */
  },

  /*
    WHY add acceptedBy and acceptedAt?
    - We need to know WHICH rescuer accepted — for tracking, accountability
    - acceptedAt lets us measure response time (important metric for emergency apps)
    - ref: "User" creates a relationship — we can do .populate("acceptedBy")
      to get full rescuer details instead of just the ID
  */
  acceptedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  acceptedAt: {
    type: Date,
    default: null,
  },

  resolvedAt: {
    type: Date,
    default: null,
  },

  timestamp: {
    type: Date,
    default: Date.now,
  },
});

alertSchema.index({ location: "2dsphere" });

/*
  WHY index on status?
  - Dashboard queries always filter by status: "active"
  - Without index, MongoDB scans every document
  - With index, it jumps directly to active alerts
  - Critical when you have thousands of alerts in DB
*/
alertSchema.index({ status: 1 });

const Alert = mongoose.model("Alert", alertSchema);
export default Alert;