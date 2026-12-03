const { rateLimit } = require("express-rate-limit");

// Slows down brute-force and credential stuffing attacks on the auth routes.
// Limits are tracked per IP address.

// Only failed logins count, so normal users are not locked out.
// 5 failed attempts per 5 mins
const loginLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many login attempts. Try again in 5 minutes." },
});

// Every registration counts, to stop mass account creation.
// 10 new accounts per 15 mins
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many accounts created. Try again in 15 minutes." },
});

module.exports = { loginLimiter, registerLimiter };
