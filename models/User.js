import mongoose, { Schema } from "mongoose";
import bcrypt from 'bcrypt'

/*
  WHY bcryptjs and not bcrypt?
  - bcrypt is a native C++ addon — can cause install issues on some systems
  - bcryptjs is pure JS, same API, no build dependencies, safer for deployment
*/

const userSchema = new Schema({
  username: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,      // MongoDB creates an index on this automatically
    lowercase: true,   // normalize before saving so "User@X.com" == "user@x.com"
    trim: true,
  },
  password: {
    type: String,
    required: true,
  },
  phone: {
    type: String,
    required: false,
  },
  role: {
    type: String,
    enum: ["rescuer", "ngo"],
    default: "rescuer",
    /*
      WHY enum here and not just String?
      - Mongoose will reject any value not in the list at the DB layer
      - Prevents dirty data even if validation middleware is bypassed
    */
  },
  // NGO-only fields — stored on same model (not separate collection)
  // WHY? NGOs and rescuers share 90% of the same fields. A separate
  // collection would require JOINs (lookups) for no real benefit at this scale.
  orgName: { type: String, default: null },
  orgWebsite: { type: String, default: null },

  createdAt: { type: Date, default: Date.now },
});

/*
  WHY pre-save hook instead of hashing in the controller?
  - If you ever update a password elsewhere (reset flow, admin panel),
    hashing happens automatically — you can't forget it
  - Keeps the controller clean and single-responsibility
*/
userSchema.pre("save", async function (next) {
  // Only hash if password field was actually changed
  // WHY? If you update username, pre-save fires again — don't re-hash an already hashed password
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  // WHY salt rounds = 10?
  // - 10 is the industry standard balance between security and performance
  // - 12+ is more secure but noticeably slower on login
  next();
});

// Instance method so password comparison logic lives with the model
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model("User", userSchema);
export default User;