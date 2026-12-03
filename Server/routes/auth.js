const express = require("express");
const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { pool } = require("../db/database");
const { clearCookieOptions, cookieName } = require("../session");
const { loginLimiter, registerLimiter } = require("../middleware/rateLimit");

const router = express.Router();
const scryptAsync = promisify(scrypt);
const PASSWORD_HASH_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };
const DUMMY_SALT = Buffer.alloc(16);
const DUMMY_PASSWORD_HASH = Buffer.alloc(PASSWORD_HASH_LENGTH);

function requireCredentials(req, res, next) {
  const { username, password } = req.body || {};

  if (
    typeof username !== "string" ||
    username.trim().length === 0 ||
    typeof password !== "string" ||
    password.length === 0
  ) {
    return res.status(400).json({
      error: "A non-empty username and password are required.",
    });
  }

  if (username.trim().length > 64 || Buffer.byteLength(password, "utf8") > 1024) {
    return res.status(400).json({
      error: "Username must be 64 characters or fewer and password must be 1024 bytes or fewer.",
    });
  }

  next();
}

function requirePasswordRequirements(req, res, next) {
  const { password } = req.body;

  if (
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9\s]/.test(password)
  ) {
    return res.status(400).json({
      error:
        "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character.",
    });
  }

  next();
}

function establishSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        return reject(error);
      }

      req.session.user = user;
      req.session.save((saveError) => {
        if (saveError) {
          return reject(saveError);
        }

        return resolve();
      });
    });
  });
}

async function verifyPassword(password, storedHash) {
  let salt = DUMMY_SALT;
  let expectedHash = DUMMY_PASSWORD_HASH;

  if (storedHash !== null) {
    const [algorithm, n, r, p, saltBase64, hashBase64, ...extra] =
      storedHash.split("$");

    if (
      extra.length > 0 ||
      algorithm !== "scrypt" ||
      Number(n) !== SCRYPT_OPTIONS.N ||
      Number(r) !== SCRYPT_OPTIONS.r ||
      Number(p) !== SCRYPT_OPTIONS.p
    ) {
      throw new Error("Stored password hash has an unsupported format.");
    }

    salt = Buffer.from(saltBase64, "base64");
    expectedHash = Buffer.from(hashBase64, "base64");

    if (salt.length !== 16 || expectedHash.length !== PASSWORD_HASH_LENGTH) {
      throw new Error("Stored password hash has an invalid length.");
    }
  }

  const actualHash = await scryptAsync(
    password,
    salt,
    PASSWORD_HASH_LENGTH,
    SCRYPT_OPTIONS,
  );
  const matches = timingSafeEqual(actualHash, expectedHash);

  return storedHash !== null && matches;
}

router.get("/me", (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  return res.json({ user: req.session.user });
});

router.post("/logout", (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }

    res.clearCookie(cookieName, clearCookieOptions);
    return res.status(204).end();
  });
});

router.post(
  "/register",
  registerLimiter,
  requireCredentials,
  requirePasswordRequirements,
  async (req, res, next) => {
    const username = req.body.username.trim();
    const { password } = req.body;

    try {
      const salt = randomBytes(16);
      const passwordHash = await scryptAsync(
        password,
        salt,
        PASSWORD_HASH_LENGTH,
        SCRYPT_OPTIONS,
      );
      const storedHash = [
        "scrypt",
        SCRYPT_OPTIONS.N,
        SCRYPT_OPTIONS.r,
        SCRYPT_OPTIONS.p,
        salt.toString("base64"),
        passwordHash.toString("base64"),
      ].join("$");

      const result = await pool.query(
        "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id",
        [username, storedHash],
      );
      const user = {
        id: result.rows[0].id,
        username,
      };

      await establishSession(req, user);

      return res.status(201).json({
        message: "Registration successful.",
        user,
      });
    } catch (error) {
      // 23505 is Postgres's unique violation code (username already taken).
      if (error.code === "23505") {
        return res.status(409).json({
          error: "A user with that username already exists.",
        });
      }

      return next(error);
    }
  },
);

router.post("/login", loginLimiter, requireCredentials, async (req, res, next) => {
  const username = req.body.username.trim();
  const { password } = req.body;

  try {
    const result = await pool.query(
      "SELECT id, username, password_hash FROM users WHERE LOWER(username) = LOWER($1)",
      [username],
    );
    const user = result.rows[0];
    const passwordMatches = await verifyPassword(
      password,
      user ? user.password_hash : null,
    );

    if (!user || !passwordMatches) {
      return res.status(401).json({
        error: "Invalid username or password.",
      });
    }

    const authenticatedUser = {
      id: user.id,
      username: user.username,
    };
    await establishSession(req, authenticatedUser);

    return res.json({
      message: "Login successful.",
      user: authenticatedUser,
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
