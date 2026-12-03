const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const express = require("express");
const { pool, initDatabase } = require("./db/database");
const { middleware: sessionMiddleware } = require("./session");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();
// Send strong ETags so browsers can check whether a response changed.
app.set("etag", "strong");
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

app.get("/health", async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok" });
});

app.use("/auth", require("./routes/auth"));
app.use("/workspaces", require("./routes/workspaces"));
app.use(
  "/workspaces/:workspaceId/notes",
  require("./routes/notes"),
);

app.use(express.static(clientBuildDirectory));

app.get("/workspace/:workspaceId", (_req, res, next) => {
  res.sendFile(path.join(clientBuildDirectory, "index.html"), (error) => {
    if (error) {
      next(error);
    }
  });
});

app.get("/", (_req, res) => {
  res.json({ message: "SecureVault API is running" });
});

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  initDatabase()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server listening on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error("Could not connect to the database:", error.message);
      process.exit(1);
    });
}

module.exports = app;