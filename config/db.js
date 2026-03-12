import { configDotenv } from "dotenv";
import mongoose from "mongoose";

configDotenv();
const URI = process.env.MONGO_URI;

const connectDB = async () => {
  try {
    await mongoose.connect(URI);
    console.log("✅ MongoDB Database connected Successfully!!");
  } catch (err) {
    console.error("❌ Database connection failed:", err.message);
  }
};

export default connectDB;
