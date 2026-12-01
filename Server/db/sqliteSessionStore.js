const session = require("express-session");
const db = require("./database");

const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

function getExpiry(sessionData) {
  const expiresAt = sessionData.cookie && sessionData.cookie.expires
    ? new Date(sessionData.cookie.expires).getTime()
    : Date.now() + SESSION_MAX_AGE_MS;

  if (!Number.isFinite(expiresAt)) {
    throw new Error("Session expiration is invalid.");
  }

  return expiresAt;
}

class SQLiteSessionStore extends session.Store {
  constructor(database = db) {
    super();
    this.db = database;
    this.db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
  }

  get(sessionId, callback) {
    try {
      const row = this.db
        .prepare("SELECT session_data, expires_at FROM sessions WHERE sid = ?")
        .get(sessionId);

      if (!row) {
        return callback(null, null);
      }

      if (row.expires_at <= Date.now()) {
        this.db.prepare("DELETE FROM sessions WHERE sid = ?").run(sessionId);
        return callback(null, null);
      }

      return callback(null, JSON.parse(row.session_data));
    } catch (error) {
      return callback(error);
    }
  }

  set(sessionId, sessionData, callback) {
    try {
      const expiresAt = getExpiry(sessionData);
      const serializedSession = JSON.stringify(sessionData);

      this.db
        .prepare(
          `INSERT INTO sessions (sid, session_data, expires_at)
           VALUES (?, ?, ?)
           ON CONFLICT(sid) DO UPDATE SET
             session_data = excluded.session_data,
             expires_at = excluded.expires_at`,
        )
        .run(sessionId, serializedSession, expiresAt);
      this.db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());

      return callback(null);
    } catch (error) {
      return callback(error);
    }
  }

  touch(sessionId, sessionData, callback) {
    try {
      this.db
        .prepare("UPDATE sessions SET expires_at = ? WHERE sid = ?")
        .run(getExpiry(sessionData), sessionId);

      return callback(null);
    } catch (error) {
      return callback(error);
    }
  }

  destroy(sessionId, callback) {
    try {
      this.db.prepare("DELETE FROM sessions WHERE sid = ?").run(sessionId);
      return callback(null);
    } catch (error) {
      return callback(error);
    }
  }
}

module.exports = SQLiteSessionStore;
