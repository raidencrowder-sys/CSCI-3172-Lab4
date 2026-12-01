const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const { pool } = require("./db/database");

const secret = process.env.SESSION_SECRET;

if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32) {
  throw new Error("SESSION_SECRET must contain at least 32 bytes.");
}

const cookieName = "securevault.sid";
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 8 * 60 * 60 * 1000,
};

const middleware = session({
  name: cookieName,
  secret,
  store: new PgSession({ pool, createTableIfMissing: true }),
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: cookieOptions,
});

module.exports = {
  middleware,
  cookieName,
  clearCookieOptions: {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
    path: cookieOptions.path,
  },
};
