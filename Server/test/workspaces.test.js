process.env.DATABASE_URL =
  process.env.DATABASE_URL || "postgres://localhost/securevault_test";

const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const { pool } = require("../db/database");
const workspacesRouter = require("../routes/workspaces");

const TEST_USER = { id: 7, username: "Alex" };

function startTestServer(user) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.session = user ? { user } : {};
    next();
  });
  app.use("/workspaces", workspacesRouter);

  return new Promise((resolve, reject) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
    server.once("error", reject);
  });
}

async function withTestServer(user, run) {
  const server = await startTestServer(user);
  const address = server.address();

  try {
    await run(`http://127.0.0.1:${address.port}/workspaces`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("workspace endpoints require authentication", async () => {
  await withTestServer(null, async (baseUrl) => {
    const response = await fetch(baseUrl);

    assert.equal(response.status, 401);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.deepEqual(await response.json(), { error: "Not authenticated." });
  });
});

test("workspace listing only returns the signed-in user's memberships", async () => {
  const originalQuery = pool.query;
  pool.query = async (query, values) => {
    assert.match(query, /FROM workspace_members membership/);
    assert.deepEqual(values, [TEST_USER.id]);
    return {
      rows: [
        {
          id: 12,
          name: "Design Team",
          join_code: "ABCD1234_EFG5678",
          created_by: 7,
          created_by_username: "Alex",
          created_at: "2026-12-02T00:00:00.000Z",
          joined_at: "2026-12-02T00:00:00.000Z",
        },
      ],
    };
  };

  try {
    await withTestServer(TEST_USER, async (baseUrl) => {
      const response = await fetch(baseUrl);
      const result = await response.json();

      assert.equal(response.status, 200);
      assert.equal(result.workspaces.length, 1);
      assert.equal(result.workspaces[0].name, "Design Team");
      assert.equal(result.workspaces[0].joinCode, "ABCD1234_EFG5678");
    });
  } finally {
    pool.query = originalQuery;
  }
});

test("workspace creation generates a join code and adds its creator", async () => {
  const originalQuery = pool.query;
  pool.query = async (query, values) => {
    assert.match(query, /INSERT INTO workspaces/);
    assert.match(query, /INSERT INTO workspace_members/);
    assert.equal(values[0], "Design Team");
    assert.match(values[1], /^[A-Z0-9_-]{16}$/);
    assert.equal(values[2], TEST_USER.id);
    assert.equal(values[3], TEST_USER.id);

    return {
      rows: [
        {
          id: 12,
          name: values[0],
          join_code: values[1],
          created_by: values[2],
          created_by_username: TEST_USER.username,
          created_at: "2026-12-02T00:00:00.000Z",
          joined_at: "2026-12-02T00:00:00.000Z",
        },
      ],
    };
  };

  try {
    await withTestServer(TEST_USER, async (baseUrl) => {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "  Design Team  " }),
      });
      const result = await response.json();

      assert.equal(response.status, 201);
      assert.equal(result.workspace.name, "Design Team");
      assert.match(result.workspace.joinCode, /^[A-Z0-9_-]{16}$/);
    });
  } finally {
    pool.query = originalQuery;
  }
});

test("joining by code adds membership and returns the workspace", async () => {
  const originalQuery = pool.query;
  let insertedMembership = false;
  pool.query = async (query, values) => {
    if (query.includes("WHERE w.join_code = $1")) {
      assert.deepEqual(values, ["ABCD1234_EFG5678"]);
      return {
        rows: [
          {
            id: 12,
            name: "Design Team",
            join_code: "ABCD1234_EFG5678",
            created_by: 3,
            created_by_username: "Morgan",
            created_at: "2026-12-02T00:00:00.000Z",
          },
        ],
      };
    }

    if (query.includes("INSERT INTO workspace_members")) {
      assert.deepEqual(values, [12, TEST_USER.id]);
      insertedMembership = true;
      return { rows: [{ joined_at: "2026-12-02T00:00:00.000Z" }] };
    }

    throw new Error("Unexpected workspace query.");
  };

  try {
    await withTestServer(TEST_USER, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joinCode: "abcd1234_efg5678" }),
      });
      const result = await response.json();

      assert.equal(response.status, 200);
      assert.equal(insertedMembership, true);
      assert.equal(result.workspace.name, "Design Team");
      assert.equal(result.workspace.createdBy.username, "Morgan");
    });
  } finally {
    pool.query = originalQuery;
  }
});

test("join codes are validated and unknown codes are rejected", async () => {
  const originalQuery = pool.query;
  let queryCount = 0;
  pool.query = async () => {
    queryCount += 1;
    return { rows: [] };
  };

  try {
    await withTestServer(TEST_USER, async (baseUrl) => {
      const malformedResponse = await fetch(`${baseUrl}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joinCode: "short" }),
      });
      assert.equal(malformedResponse.status, 400);

      const unknownResponse = await fetch(`${baseUrl}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joinCode: "ABCD1234_EFG5678" }),
      });
      assert.equal(unknownResponse.status, 404);
      assert.equal(queryCount, 1);
    });
  } finally {
    pool.query = originalQuery;
  }
});
