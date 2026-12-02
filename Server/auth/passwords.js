const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");

const scryptAsync = promisify(scrypt);
const PASSWORD_HASH_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };
const DUMMY_SALT = Buffer.alloc(16);
const DUMMY_PASSWORD_HASH = Buffer.alloc(PASSWORD_HASH_LENGTH);

async function hashPassword(password) {
  const salt = randomBytes(16);
  const passwordHash = await scryptAsync(
    password,
    salt,
    PASSWORD_HASH_LENGTH,
    SCRYPT_OPTIONS,
  );

  return [
    "scrypt",
    SCRYPT_OPTIONS.N,
    SCRYPT_OPTIONS.r,
    SCRYPT_OPTIONS.p,
    salt.toString("base64"),
    passwordHash.toString("base64"),
  ].join("$");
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

module.exports = { hashPassword, verifyPassword };
