import { Schema } from "mongoose";
import mongoose from "mongoose";

const alertSchema = new Schema({
    phoneNumber: { 
        type: String, 
        required: true
    },
    username: {
        type: String,
        required: false 
    },

    // Emergency Details
    emergencyType: {
        type: String,
        required: true,
        enum: ["fire", "medical", "accident", "crime", "landslide", "Flood", "other"] 
    },
    message: {
        type: String,
        required: false
    },
    nearestLandmark: {
        type: String,
        required: true
    },

    // Critical Geospatial Data
    location: {
        type: {
            type: String,
            enum: ['Point'], 
            required: true,
            default: 'Point'
        },
        coordinates: {
            type: [Number], // [longitude, latitude]-- it should be in this order
            required: true
        }
    },

    // System Metadata
    status: {
        type: String,
        enum: ["active", "acknowledged", "resolved"],
        default: "active"
    },
    timestamp: {
        type: Date,
        default: Date.now 
    }
});

alertSchema.index({ location: "2dsphere" });

const Alert = mongoose.model("Alert", alertSchema);
export default Alert;