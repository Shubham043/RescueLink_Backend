/*
  WHY a global error handler?
  - One place to control all error responses — consistent shape every time
  - No duplicate error formatting across 10+ controllers
  - In production, hides stack traces from the client (security)
  - Express recognizes a 4-argument middleware as an error handler automatically
*/

export const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.url} →`, err.message);

  // Mongoose duplicate key error (e.g. email already registered)
  // WHY handle separately? Mongoose throws code 11000 for unique constraint violations
  // We want to return a clean "email already exists" message, not a raw DB error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({
      success: false,
      message: `${field} is already registered`,
    });
  }

  // Mongoose validation error
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.join(", "),
    });
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
  if (err.name === "TokenExpiredError") {
    return res.status(401).json({ success: false, message: "Token expired, please login again" });
  }

  // Default fallback
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error",
    // WHY hide stack in production?
    // Stack traces expose your file structure and logic to attackers
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};