process.env.DATABASE_URL =
  process.env.DATABASE_URL || "postgres://localhost/securevault_test";

const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const { pool } = require("../db/database");
const notesRouter = require("../routes/notes");

const TEST_USER = { id: 7, username: "Alex" };
const TEST_WORKSPACE_ID = 5;

function startTestServer(user) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.session = user ? { user } : {};
    next();
  });
  app.use("/workspaces/:workspaceId/notes", notesRouter);

  return new Promise((resolve, reject) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
    server.once("error", reject);
  });
}

async function withTestServer(user, run, { isMember = true } = {}) {
  const originalQuery = pool.query;
  pool.query = async (query, values = []) => {
    if (query.includes("FROM workspace_members")) {
      const isAuthorized =
        user &&
        isMember &&
        values[0] === TEST_WORKSPACE_ID &&
        values[1] === user.id;
      return { rows: isAuthorized ? [{ workspace_id: TEST_WORKSPACE_ID }] : [] };
    }

    return originalQuery.call(pool, query, values);
  };

  const server = await startTestServer(user);
  const address = server.address();

  try {
    await run(`http://127.0.0.1:${address.port}/workspaces/${TEST_WORKSPACE_ID}/notes`);
  } finally {
    pool.query = originalQuery;
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("notes require authentication and workspace membership", async () => {
  await withTestServer(null, async (baseUrl) => {
    const response = await fetch(baseUrl);

    assert.equal(response.status, 401);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.deepEqual(await response.json(), { error: "Not authenticated." });
  });

  await withTestServer(TEST_USER, async (baseUrl) => {
    const response = await fetch(baseUrl);

    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), {
      error: "You must join this workspace to access its notes.",
    });
  }, { isMember: false });
});

test("note input rejects empty titles, null bytes, and oversized content", async () => {
  await withTestServer(TEST_USER, async (baseUrl) => {
    const emptyTitleResponse = await fetch(baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "  ", content: "" }),
    });

    assert.equal(emptyTitleResponse.status, 400);

    const nullCharacterResponse = await fetch(baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Valid title", content: "Invalid\u0000text" }),
    });

    assert.equal(nullCharacterResponse.status, 400);

    const oversizedContentResponse = await fetch(baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Valid title", content: "x".repeat(20001) }),
    });

    assert.equal(oversizedContentResponse.status, 400);
  });
});

test("creating a note associates it with the selected workspace and user", async () => {
  const originalQuery = pool.query;
  pool.query = async (query, values) => {
    assert.match(query, /INSERT INTO notes/);
    assert.deepEqual(values, [
      TEST_WORKSPACE_ID,
      "Team update",
      "Shared details",
      TEST_USER.id,
    ]);

    return {
      rows: [
        {
          id: 3,
          title: values[1],
          content: values[2],
          created_by: values[3],
          created_at: "2026-12-02T00:00:00.000Z",
          updated_at: "2026-12-02T00:00:00.000Z",
        },
      ],
    };
  };

  try {
    await withTestServer(TEST_USER, async (baseUrl) => {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Team update", content: "Shared details" }),
      });
      const result = await response.json();

      assert.equal(response.status, 201);
      assert.deepEqual(result.note.createdBy, TEST_USER);
      assert.equal(result.note.title, "Team update");
      assert.equal(result.note.content, "Shared details");
    });
  } finally {
    pool.query = originalQuery;
  }
});

test("note CRUD is scoped to the selected workspace", async () => {
  const originalQuery = pool.query;
  const noteRow = {
    id: 3,
    title: "Team update",
    content: "Shared details",
    created_by: TEST_USER.id,
    created_by_username: TEST_USER.username,
    created_at: "2026-12-02T00:00:00.000Z",
    updated_at: "2026-12-02T00:00:00.000Z",
  };

  pool.query = async (query, values = []) => {
    if (query.includes("FROM workspace_members")) {
      return { rows: [{ workspace_id: TEST_WORKSPACE_ID }] };
    }
    if (query.includes("ORDER BY n.updated_at DESC")) {
      assert.deepEqual(values, [TEST_WORKSPACE_ID]);
      return { rows: [noteRow] };
    }
    if (query.includes("WHERE n.workspace_id = $1 AND n.id = $2")) {
      assert.deepEqual(values, [TEST_WORKSPACE_ID, values[1]]);
      return { rows: values[1] === 3 ? [noteRow] : [] };
    }
    if (query.includes("WITH updated_note")) {
      assert.deepEqual(values, [
        TEST_WORKSPACE_ID,
        3,
        "Edited title",
        "Edited details",
      ]);
      return {
        rows: [
          {
            ...noteRow,
            title: values[2],
            content: values[3],
          },
        ],
      };
    }
    if (query.includes("DELETE FROM notes")) {
      assert.deepEqual(values[0], TEST_WORKSPACE_ID);
      return { rowCount: values[1] === 3 ? 1 : 0 };
    }

    throw new Error("Unexpected notes query.");
  };

  try {
    await withTestServer(TEST_USER, async (baseUrl) => {
      const listResponse = await fetch(baseUrl);
      assert.equal(listResponse.status, 200);
      assert.equal((await listResponse.json()).notes[0].id, 3);

      const readResponse = await fetch(`${baseUrl}/3`);
      assert.equal(readResponse.status, 200);
      assert.equal((await readResponse.json()).note.title, "Team update");

      const missingResponse = await fetch(`${baseUrl}/99`);
      assert.equal(missingResponse.status, 404);

      const updateResponse = await fetch(`${baseUrl}/3`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Edited title", content: "Edited details" }),
      });
      assert.equal(updateResponse.status, 200);
      assert.equal((await updateResponse.json()).note.title, "Edited title");

      const deleteResponse = await fetch(`${baseUrl}/3`, {
        method: "DELETE",
      });
      assert.equal(deleteResponse.status, 204);

      const missingDeleteResponse = await fetch(`${baseUrl}/99`, {
        method: "DELETE",
      });
      assert.equal(missingDeleteResponse.status, 404);
    });
  } finally {
    pool.query = originalQuery;
  }
});

test("malformed workspace and note IDs are rejected", async () => {
  await withTestServer(TEST_USER, async (baseUrl) => {
    const malformedNoteId = await fetch(`${baseUrl}/not-an-id`);
    assert.equal(malformedNoteId.status, 400);

    const malformedWorkspaceId = await fetch(
      `${baseUrl.replace(`/${TEST_WORKSPACE_ID}/notes`, "/not-an-id/notes")}`,
    );
    assert.equal(malformedWorkspaceId.status, 400);
  });
});
