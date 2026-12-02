process.env.DATABASE_URL =
  process.env.DATABASE_URL || "postgres://localhost/securevault_test";

const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const { pool } = require("../db/database");
const notesRouter = require("../routes/notes");

function startTestServer(user) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.session = user ? { user } : {};
    next();
  });
  app.use("/notes", notesRouter);

  return new Promise((resolve, reject) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
    server.once("error", reject);
  });
}

async function withTestServer(user, run) {
  const server = await startTestServer(user);
  const address = server.address();

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("notes require an authenticated session and are not cacheable", async () => {
  await withTestServer(null, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/notes`);

    assert.equal(response.status, 401);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.deepEqual(await response.json(), { error: "Not authenticated." });
  });
});

test("note input rejects empty titles and oversized content", async () => {
  await withTestServer({ id: 7, username: "Alex" }, async (baseUrl) => {
    const emptyTitleResponse = await fetch(`${baseUrl}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "  ", content: "" }),
    });

    assert.equal(emptyTitleResponse.status, 400);

    const nullCharacterResponse = await fetch(`${baseUrl}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Valid title", content: "Invalid\u0000text" }),
    });

    assert.equal(nullCharacterResponse.status, 400);

    const oversizedContentResponse = await fetch(`${baseUrl}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Valid title", content: "x".repeat(20001) }),
    });

    assert.equal(oversizedContentResponse.status, 400);
  });
});

test("creating a note stores the authenticated user as its creator", async () => {
  const originalQuery = pool.query;
  pool.query = async (query, values) => {
    assert.match(query, /INSERT INTO notes/);
    assert.deepEqual(values, ["Team update", "Shared details", 7]);

    return {
      rows: [
        {
          id: 3,
          title: values[0],
          content: values[1],
          created_by: values[2],
          created_at: "2026-12-02T00:00:00.000Z",
          updated_at: "2026-12-02T00:00:00.000Z",
        },
      ],
    };
  };

  try {
    await withTestServer({ id: 7, username: "Alex" }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Team update", content: "Shared details" }),
      });
      const result = await response.json();

      assert.equal(response.status, 201);
      assert.deepEqual(result.note.createdBy, { id: 7, username: "Alex" });
      assert.equal(result.note.title, "Team update");
      assert.equal(result.note.content, "Shared details");
    });
  } finally {
    pool.query = originalQuery;
  }
});

test("shared notes can be listed, read, updated, and deleted", async () => {
  const originalQuery = pool.query;
  const noteRow = {
    id: 3,
    title: "Team update",
    content: "Shared details",
    created_by: 7,
    created_by_username: "Alex",
    created_at: "2026-12-02T00:00:00.000Z",
    updated_at: "2026-12-02T00:00:00.000Z",
  };

  pool.query = async (query, values = []) => {
    if (query.includes("ORDER BY n.updated_at DESC")) {
      return { rows: [noteRow] };
    }

    if (query.includes("WHERE n.id = $1")) {
      return { rows: values[0] === 3 ? [noteRow] : [] };
    }

    if (query.includes("WITH updated_note")) {
      assert.deepEqual(values, [3, "Edited title", "Edited details"]);
      return {
        rows: [
          {
            ...noteRow,
            title: values[1],
            content: values[2],
          },
        ],
      };
    }

    if (query.includes("DELETE FROM notes")) {
      return { rowCount: values[0] === 3 ? 1 : 0 };
    }

    throw new Error("Unexpected notes query.");
  };

  try {
    await withTestServer({ id: 7, username: "Alex" }, async (baseUrl) => {
      const listResponse = await fetch(`${baseUrl}/notes`);
      assert.equal(listResponse.status, 200);
      assert.equal((await listResponse.json()).notes[0].id, 3);

      const readResponse = await fetch(`${baseUrl}/notes/3`);
      assert.equal(readResponse.status, 200);
      assert.equal((await readResponse.json()).note.title, "Team update");

      const missingResponse = await fetch(`${baseUrl}/notes/99`);
      assert.equal(missingResponse.status, 404);

      const updateResponse = await fetch(`${baseUrl}/notes/3`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Edited title", content: "Edited details" }),
      });
      assert.equal(updateResponse.status, 200);
      assert.equal((await updateResponse.json()).note.title, "Edited title");

      const deleteResponse = await fetch(`${baseUrl}/notes/3`, {
        method: "DELETE",
      });
      assert.equal(deleteResponse.status, 204);

      const missingDeleteResponse = await fetch(`${baseUrl}/notes/99`, {
        method: "DELETE",
      });
      assert.equal(missingDeleteResponse.status, 404);
    });
  } finally {
    pool.query = originalQuery;
  }
});

test("malformed note IDs are rejected before database access", async () => {
  await withTestServer({ id: 7, username: "Alex" }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/notes/not-an-id`);

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      error: "Note ID must be a positive integer.",
    });
  });
});
