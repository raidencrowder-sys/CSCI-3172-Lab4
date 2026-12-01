const fs = require("node:fs");
const path = require("node:path");
const session = require("express-session");
const SQLiteSessionStore = require("./db/sqliteSessionStore");

require("dotenv").config({ path: path.join(__dirname, ".env") });

const secretFilePath =
  process.env.SESSION_SECRET_FILE || "/etc/secrets/SESSION_SECRET";
let secret = process.env.SESSION_SECRET;

if (!secret && fs.existsSync(secretFilePath)) {
  secret = fs.readFileSync(secretFilePath, "utf8").trim();
}

if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32) {
  throw new Error(
    `SESSION_SECRET must contain at least 32 bytes or be provided in ${secretFilePath}.`,
  );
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
  store: new SQLiteSessionStore(),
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
