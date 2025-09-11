import Alert from "../models/Alert.js";
import { getIO } from "../sockets/sockethandler.js";
import Joi from "joi";
export const sendSos = async(req,res)=>{
    try {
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
                coordinates: [longitude, latitude] 
            }
        })
        const savedAlert = await newAlert.save();
        const io = getIO();
        io.emit("newAlert",{
           newAlert
        })

        res.status(201).json({
            message: "Alert created successfully!",
            alert: savedAlert
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error creating alert", error: error.message });
    }

}

export const getLocation = async (req, res) => {
  try {
    const alerts = await Alert.find();

    res.status(200).json({
      success: true,
      count: alerts.length,
      data: alerts
    });
  } catch (error) {
    console.error("Error fetching alerts:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching active alerts",
      error: error.message
    });
  }
};

// export default sendSos;