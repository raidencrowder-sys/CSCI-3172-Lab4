const { hashPassword } = require("../auth/passwords");

function validateDemoCredentials(username, password) {
  if (
    username.trim().length === 0 ||
    username.trim().length > 64 ||
    password.length === 0 ||
    Buffer.byteLength(password, "utf8") > 1024
  ) {
    throw new Error("Demo credentials have invalid lengths.");
  }

  if (
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9\s]/.test(password)
  ) {
    throw new Error(
      "Demo password must include uppercase, lowercase, a number, and a special character.",
    );
  }
}

async function seedDemoUser(database, environment = process.env) {
  const configuredUsername = environment.DEMO_USERNAME;
  const configuredPassword = environment.DEMO_PASSWORD;

  if (configuredUsername === undefined && configuredPassword === undefined) {
    return false;
  }

  if (
    typeof configuredUsername !== "string" ||
    typeof configuredPassword !== "string"
  ) {
    throw new Error("Set both DEMO_USERNAME and DEMO_PASSWORD to seed the demo account.");
  }

  const username = configuredUsername.trim();
  validateDemoCredentials(username, configuredPassword);

  const existingUser = database
    .prepare("SELECT 1 FROM users WHERE username = ?")
    .get(username);

  if (existingUser) {
    return false;
  }

  const passwordHash = await hashPassword(configuredPassword);
  const result = database
    .prepare("INSERT OR IGNORE INTO users (username, password_hash) VALUES (?, ?)")
    .run(username, passwordHash);

  return result.changes === 1;
}

module.exports = seedDemoUser;
