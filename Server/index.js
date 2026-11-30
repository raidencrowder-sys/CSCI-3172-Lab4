const express = require("express");
const db = require("./db/database");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ message: "SecureVault API is running" });
});

app.get("/health", (_req, res) => {
  db.prepare("SELECT 1").get();
  res.json({ status: "ok" });
});

app.use("/auth", require("./routes/auth"));

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

module.exports = app;