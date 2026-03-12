import jwt from "jsonwebtoken";
import User from "../models/User.js";
import asyncHandler from "../utils/handler.js";
import { registerSchema, loginSchema } from "../validation/auth.validation.js";

/*
  WHY generate token as a separate function?
  - Used in both register AND login — DRY principle
  - Easy to change token config (expiry, algorithm) in one place
*/
const generateToken = (user) => {
  /*
    WHY only store id, role, email in the token payload?
    - JWTs are base64 encoded, NOT encrypted — anyone can decode them
    - Never store sensitive data (password hash, personal info) in JWT
    - The less data in the token, the smaller it is (sent with every request)

    WHY 7d expiry?
    - Short enough to limit damage if token is stolen
    - Long enough that rescuers aren't logged out mid-emergency
    - For a production app, pair with refresh tokens for better security
  */
  return jwt.sign(
    { id: user._id, role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// Strips password from user object before sending to client
// WHY not just delete user.password?
// Mongoose documents are not plain objects — we call .toObject() first
const sanitizeUser = (user) => {
  const obj = user.toObject();
  delete obj.password;
  return obj;
};

// ─── REGISTER ────────────────────────────────────────────────────────────────
export const register = asyncHandler(async (req, res) => {
  // Step 1: Validate input with Joi
  const { error, value } = registerSchema.validate(req.body, {
    abortEarly: false, // WHY? Return ALL validation errors at once, not just the first
  });

  if (error) {
    const messages = error.details.map((d) => d.message);
    return res.status(400).json({ success: false, message: messages.join(", ") });
  }

  const { username, email, password, phone, role, orgName, orgWebsite } = value;

  // Step 2: Check if email already exists
  // WHY check manually instead of relying on the unique index error?
  // We can return a cleaner, more specific message before hitting the DB constraint
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return res.status(409).json({ success: false, message: "Email is already registered" });
  }

  // Step 3: Create user
  // WHY not pass req.body directly to User()?
  // Never trust raw input — only pass validated + destructured fields
  const user = await User.create({
    username,
    email,
    password, // gets hashed by pre-save hook in the model
    phone,
    role,
    orgName: role === "ngo" ? orgName : null,
    orgWebsite: role === "ngo" ? orgWebsite : null,
  });

  // Step 4: Generate token and respond
  const token = generateToken(user);

  res.status(201).json({
    success: true,
    message: "Account created successfully",
    token,
    user: sanitizeUser(user),
  });
});

// ─── LOGIN ────────────────────────────────────────────────────────────────────
export const login = asyncHandler(async (req, res) => {
  // Step 1: Validate input
  const { error, value } = loginSchema.validate(req.body, { abortEarly: false });
  if (error) {
    const messages = error.details.map((d) => d.message);
    return res.status(400).json({ success: false, message: messages.join(", ") });
  }

  const { email, password } = value;

  // Step 2: Find user — include password field (excluded by default if you add `select: false`)
  const user = await User.findOne({ email });

  /*
    WHY check user AND password together, with the same error message?
    - If we say "email not found" vs "wrong password" separately,
      attackers can enumerate which emails are registered (user enumeration attack)
    - Generic "Invalid credentials" prevents this
  */
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ success: false, message: "Invalid email or password" });
  }

  // Step 3: Respond with token
  const token = generateToken(user);

  res.status(200).json({
    success: true,
    message: "Login successful",
    token,
    user: sanitizeUser(user),
  });
});

// ─── GET ME ───────────────────────────────────────────────────────────────────
/*
  WHY a /me endpoint?
  - On app reload, frontend can verify the token is still valid
    and fetch fresh user data without storing stale info in localStorage
*/
export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("-password");
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }
  res.status(200).json({ success: true, user });
});