const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const express = require("express");
const db = require("./db/database");
const seedDemoUser = require("./db/seedDemoUser");
const { middleware: sessionMiddleware } = require("./session");

const app = express();
const PORT = process.env.PORT || 3000;
const clientBuildDirectory = path.join(__dirname, "..", "Client", "dist");
const trustProxyHops = process.env.TRUST_PROXY_HOPS;

if (trustProxyHops) {
  const hopCount = Number(trustProxyHops);
  if (!Number.isInteger(hopCount) || hopCount < 1) {
    throw new Error("TRUST_PROXY_HOPS must be a positive integer.");
  }
  app.set("trust proxy", hopCount);
}

app.use(express.json());
app.use(sessionMiddleware);

app.get("/health", (_req, res) => {
  db.prepare("SELECT 1").get();
  res.json({ status: "ok" });
});

app.use("/auth", require("./routes/auth"));

app.use(express.static(clientBuildDirectory));

app.get("/", (_req, res) => {
  res.json({ message: "SecureVault API is running" });
});

if (require.main === module) {
  seedDemoUser(db)
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server listening on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error("Server startup failed while seeding the demo account:", error);
      process.exitCode = 1;
    });
}

module.exports = app;