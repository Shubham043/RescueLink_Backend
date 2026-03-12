import jwt from "jsonwebtoken";
import asyncHandler from "../utils/handler.js";

/*
  WHY middleware instead of checking token inside each controller?
  - DRY: write auth logic once, apply it to any route with one line
  - If you add /api/SOS/:id/accept later, just add `protect` to that route
  - Separates authentication (who are you?) from authorization (what can you do?)
*/

export const protect = asyncHandler(async (req, res, next) => {
  let token;

  /*
    WHY Bearer token in Authorization header instead of cookies?
    - Mobile apps and third-party clients can't use cookies easily
    - Authorization header is the REST API standard
    - Cookies are better for browser-only apps (CSRF protection), but
      for an API consumed by React + potential mobile apps, Bearer is cleaner

    Format: Authorization: Bearer <token>
  */
  if (req.headers.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    const err = new Error("Not authorized — no token provided");
    err.status = 401;
    return next(err);
  }

  // jwt.verify throws if token is invalid or expired
  // asyncHandler will catch it and pass to global error handler
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  /*
    WHY attach to req.user?
    - Makes user data available to every downstream controller
    - Controllers can do req.user._id, req.user.role without another DB call
    - We store minimal data in the token (id + role) — no sensitive info
  */
  req.user = {
    _id: decoded.id,
    role: decoded.role,
    email: decoded.email,
  };

  next();
});

/*
  WHY a separate authorizeRole middleware?
  - protect answers "are you logged in?"
  - authorizeRole answers "do you have permission?"
  - Keeping them separate means you can mix and match:
      router.delete('/alert/:id', protect, authorizeRole('admin'), deleteAlert)
*/
export const authorizeRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      const err = new Error(`Role '${req.user.role}' is not allowed to access this route`);
      err.status = 403;
      return next(err);
    }
    next();
  };
};