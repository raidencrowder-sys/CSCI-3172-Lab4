const express = require("express");
const { randomBytes } = require("node:crypto");
const { pool } = require("../db/database");

const router = express.Router();
const MAX_WORKSPACE_NAME_LENGTH = 100;
const JOIN_CODE_PATTERN = /^[A-Z0-9_-]{16}$/;

function formatWorkspace(row) {
  return {
    id: row.id,
    name: row.name,
    joinCode: row.join_code,
    createdBy: {
      id: row.created_by,
      username: row.created_by_username,
    },
    createdAt: row.created_at,
    joinedAt: row.joined_at,
  };
}

router.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");

  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  next();
});

function validateWorkspaceName(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "A workspace name is required." });
  }

  const { name } = body;
  if (typeof name !== "string" || name.trim().length === 0) {
    return res.status(400).json({ error: "A non-empty workspace name is required." });
  }

  if (
    name.includes("\0") ||
    Array.from(name.trim()).length > MAX_WORKSPACE_NAME_LENGTH
  ) {
    return res.status(400).json({
      error: `Workspace name must be ${MAX_WORKSPACE_NAME_LENGTH} characters or fewer.`,
    });
  }

  req.workspaceName = name.trim();
  next();
}

function validateJoinCode(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "A join code is required." });
  }

  const joinCode =
    typeof body.joinCode === "string" ? body.joinCode.trim().toUpperCase() : "";
  if (!JOIN_CODE_PATTERN.test(joinCode)) {
    return res.status(400).json({ error: "Enter a valid 16-character join code." });
  }

  req.joinCode = joinCode;
  next();
}

router.get("/", async (req, res) => {
  const result = await pool.query(
    `
      SELECT
        w.id,
        w.name,
        w.join_code,
        w.created_by,
        creator.username AS created_by_username,
        w.created_at,
        membership.joined_at
      FROM workspace_members membership
      JOIN workspaces w ON w.id = membership.workspace_id
      JOIN users creator ON creator.id = w.created_by
      WHERE membership.user_id = $1
      ORDER BY w.name, w.id
    `,
    [req.session.user.id],
  );

  return res.json({ workspaces: result.rows.map(formatWorkspace) });
});

router.post("/", validateWorkspaceName, async (req, res) => {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const joinCode = randomBytes(12).toString("base64url").toUpperCase();

    try {
      const result = await pool.query(
        `
          WITH new_workspace AS (
            INSERT INTO workspaces (name, join_code, created_by)
            VALUES ($1, $2, $3)
            RETURNING id, name, join_code, created_by, created_at
          ),
          new_membership AS (
            INSERT INTO workspace_members (workspace_id, user_id)
            SELECT id, $4 FROM new_workspace
            RETURNING workspace_id, joined_at
          )
          SELECT
            new_workspace.id,
            new_workspace.name,
            new_workspace.join_code,
            new_workspace.created_by,
            creator.username AS created_by_username,
            new_workspace.created_at,
            new_membership.joined_at
          FROM new_workspace
          JOIN new_membership
            ON new_membership.workspace_id = new_workspace.id
          JOIN users creator ON creator.id = new_workspace.created_by
        `,
        [
          req.workspaceName,
          joinCode,
          req.session.user.id,
          req.session.user.id,
        ],
      );

      return res.status(201).json({
        workspace: formatWorkspace(result.rows[0]),
      });
    } catch (error) {
      const joinCodeConflict =
        error.code === "23505" &&
        error.constraint === "workspaces_join_code_key";
      if (!joinCodeConflict || attempt === 2) {
        throw error;
      }
    }
  }
});

router.post("/join", validateJoinCode, async (req, res) => {
  const workspaceResult = await pool.query(
    `
      SELECT
        w.id,
        w.name,
        w.join_code,
        w.created_by,
        creator.username AS created_by_username,
        w.created_at
      FROM workspaces w
      JOIN users creator ON creator.id = w.created_by
      WHERE w.join_code = $1
    `,
    [req.joinCode],
  );

  if (workspaceResult.rows.length === 0) {
    return res.status(404).json({ error: "No workspace matches that join code." });
  }

  const workspace = workspaceResult.rows[0];
  const membershipResult = await pool.query(
    `
      INSERT INTO workspace_members (workspace_id, user_id)
      VALUES ($1, $2)
      ON CONFLICT (workspace_id, user_id)
      DO UPDATE SET user_id = EXCLUDED.user_id
      RETURNING joined_at
    `,
    [workspace.id, req.session.user.id],
  );

  return res.json({
    workspace: formatWorkspace({
      ...workspace,
      joined_at: membershipResult.rows[0].joined_at,
    }),
  });
});

module.exports = router;
