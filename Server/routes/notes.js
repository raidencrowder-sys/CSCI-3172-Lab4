const express = require("express");
const { pool } = require("../db/database");

const router = express.Router({ mergeParams: true });
const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_LENGTH = 20000;
const NOTE_COLUMNS = `
  n.id,
  n.title,
  n.content,
  n.created_by,
  u.username AS created_by_username,
  n.created_at,
  n.updated_at
`;

function formatNote(row) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    createdBy: {
      id: row.created_by,
      username: row.created_by_username,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");

  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: "Not authenticated." });
  }

  next();
});

router.use((req, res, next) => {
  if (!/^[1-9]\d*$/.test(req.params.workspaceId)) {
    return res.status(400).json({
      error: "Workspace ID must be a positive integer.",
    });
  }

  const workspaceId = Number(req.params.workspaceId);
  if (!Number.isSafeInteger(workspaceId) || workspaceId > 2147483647) {
    return res.status(400).json({
      error: "Workspace ID must be a positive integer.",
    });
  }

  req.workspaceId = workspaceId;
  next();
});

router.use(async (req, res, next) => {
  const result = await pool.query(
    `
      SELECT 1
      FROM workspace_members
      WHERE workspace_id = $1 AND user_id = $2
    `,
    [req.workspaceId, req.session.user.id],
  );

  if (result.rows.length === 0) {
    return res.status(403).json({
      error: "You must join this workspace to access its notes.",
    });
  }

  next();
});

function validateNoteId(req, res, next) {
  if (!/^[1-9]\d*$/.test(req.params.id)) {
    return res.status(400).json({ error: "Note ID must be a positive integer." });
  }

  const noteId = Number(req.params.id);
  if (!Number.isSafeInteger(noteId) || noteId > 2147483647) {
    return res.status(400).json({ error: "Note ID must be a positive integer." });
  }

  req.noteId = noteId;
  next();
}

function validateNoteInput(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "A note title and content are required." });
  }

  const { title, content } = body;
  if (typeof title !== "string" || title.trim().length === 0) {
    return res.status(400).json({ error: "A non-empty note title is required." });
  }

  if (
    title.includes("\0") ||
    (typeof content === "string" && content.includes("\0"))
  ) {
    return res.status(400).json({
      error: "Note text contains an unsupported character.",
    });
  }

  if (Array.from(title.trim()).length > MAX_TITLE_LENGTH) {
    return res.status(400).json({
      error: `Note title must be ${MAX_TITLE_LENGTH} characters or fewer.`,
    });
  }

  if (
    typeof content !== "string" ||
    Array.from(content).length > MAX_CONTENT_LENGTH
  ) {
    return res.status(400).json({
      error: `Note content must be text with at most ${MAX_CONTENT_LENGTH} characters.`,
    });
  }

  req.noteInput = { title: title.trim(), content };
  next();
}

router.get("/", async (req, res) => {
  const result = await pool.query(
    `
      SELECT ${NOTE_COLUMNS}
      FROM notes n
      JOIN users u ON u.id = n.created_by
      WHERE n.workspace_id = $1
      ORDER BY n.updated_at DESC, n.id DESC
    `,
    [req.workspaceId],
  );

  return res.json({ notes: result.rows.map(formatNote) });
});

router.get("/:id", validateNoteId, async (req, res) => {
  const result = await pool.query(
    `
      SELECT ${NOTE_COLUMNS}
      FROM notes n
      JOIN users u ON u.id = n.created_by
      WHERE n.workspace_id = $1 AND n.id = $2
    `,
    [req.workspaceId, req.noteId],
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ error: "Note not found." });
  }

  return res.json({ note: formatNote(result.rows[0]) });
});

router.post("/", validateNoteInput, async (req, res) => {
  const { title, content } = req.noteInput;
  const result = await pool.query(
    `
      INSERT INTO notes (workspace_id, title, content, created_by)
      VALUES ($1, $2, $3, $4)
      RETURNING id, title, content, created_by, created_at, updated_at
    `,
    [req.workspaceId, title, content, req.session.user.id],
  );

  const row = result.rows[0];
  return res.status(201).json({
    note: formatNote({
      ...row,
      created_by_username: req.session.user.username,
    }),
  });
});

router.put("/:id", validateNoteId, validateNoteInput, async (req, res) => {
  const { title, content } = req.noteInput;
  const result = await pool.query(
    `
      WITH updated_note AS (
        UPDATE notes
        SET title = $3, content = $4, updated_at = now()
        WHERE workspace_id = $1 AND id = $2
        RETURNING id, title, content, created_by, created_at, updated_at
      )
      SELECT updated_note.*, users.username AS created_by_username
      FROM updated_note
      JOIN users ON users.id = updated_note.created_by
    `,
    [req.workspaceId, req.noteId, title, content],
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ error: "Note not found." });
  }

  return res.json({ note: formatNote(result.rows[0]) });
});

router.delete("/:id", validateNoteId, async (req, res) => {
  const result = await pool.query(
    "DELETE FROM notes WHERE workspace_id = $1 AND id = $2",
    [req.workspaceId, req.noteId],
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ error: "Note not found." });
  }

  return res.status(204).end();
});

module.exports = router;
