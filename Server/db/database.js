const { Pool } = require("pg");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Add it to Server/.env.");
}

// SSL is needed when connecting from outside Render (DB_SSL=true locally).
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
});

const schema = `
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username TEXT NOT NULL CHECK (length(trim(username)) > 0),
    password_hash TEXT NOT NULL CHECK (length(password_hash) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  -- Usernames are unique regardless of case.
  CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx
    ON users (LOWER(username));

  CREATE TABLE IF NOT EXISTS workspaces (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
    join_code TEXT NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT workspaces_join_code_key UNIQUE (join_code),
    CONSTRAINT workspaces_join_code_format
      CHECK (join_code ~ '^[A-Z0-9_-]{16}$')
  );

  CREATE TABLE IF NOT EXISTS workspace_members (
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id)
  );

  CREATE INDEX IF NOT EXISTS workspace_members_user_idx
    ON workspace_members (user_id, workspace_id);

  CREATE TABLE IF NOT EXISTS notes (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
    content TEXT NOT NULL CHECK (length(content) <= 20000),
    workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  ALTER TABLE notes
    ADD COLUMN IF NOT EXISTS workspace_id INTEGER
    REFERENCES workspaces(id) ON DELETE CASCADE;

  DELETE FROM notes WHERE workspace_id IS NULL;

  ALTER TABLE notes
    ALTER COLUMN workspace_id SET NOT NULL;

  CREATE INDEX IF NOT EXISTS notes_workspace_updated_at_idx
    ON notes (workspace_id, updated_at DESC, id DESC);
`;

async function initDatabase() {
  await pool.query(schema);
}

module.exports = { pool, initDatabase };
