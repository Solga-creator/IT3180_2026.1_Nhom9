import test from "node:test";
import assert from "node:assert/strict";
import app from "../app.js";
import { pool } from "../config/database.js";
import { signToken } from "../middlewares/auth.js";
async function server(run) {
  const s = app.listen(0, "127.0.0.1");
  await new Promise((r) => s.once("listening", r));
  try {
    await run(`http://127.0.0.1:${s.address().port}`);
  } finally {
    await new Promise((r) => s.close(r));
  }
}
test("S2 HTTP permission matrix protects S1 writes, funds, financial records and resident routes", async (t) => {
  const roles = {
    1: "ADMIN",
    2: "ACCOUNTANT",
    3: "TREASURER",
    4: "BQT",
    5: "RESIDENT",
  };
  t.mock.method(pool, "query", async (sql, params = []) => {
    if (/FROM users/i.test(sql))
      return [
        [
          {
            id: params[0],
            username: "test",
            role: roles[params[0]],
            account_status: "ACTIVE",
            token_version: 0,
          },
        ],
        [],
      ];
    throw new Error("Forbidden actions must not reach business SQL");
  });
  await server(async (base) => {
    const cases = [
      ["POST", "/api/payments", 2],
      ["POST", "/api/contributions", 2],
      ["PUT", "/api/fees/rates", 3],
      ["PATCH", "/api/campaigns/1/status", 3],
      ["POST", "/api/apartments", 2],
      ["POST", "/api/residents", 3],
      ["GET", "/api/audit-logs", 4],
      ["GET", "/api/me/bills", 1],
      ["GET", "/api/reports/collections", 5],
    ];
    for (const [method, path, userId] of cases) {
      const result = await fetch(base + path, {
        method,
        headers: {
          Authorization:
            "Bearer " +
            signToken({
              id: userId,
              username: "test",
              role: roles[userId],
              token_version: 0,
            }),
          "Content-Type": "application/json",
        },
        ...(method === "GET" ? {} : { body: "{}" }),
      });
      assert.equal(result.status, 403, `${method} ${path} as ${roles[userId]}`);
      assert.equal((await result.json()).success, false);
    }
    assert.equal((await fetch(base + "/api/me/bills")).status, 401);
  });
});
test("S2 HTTP returns pagination contract for allowed list endpoint", async (t) => {
  t.mock.method(pool, "query", async (sql) =>
    /FROM users/i.test(sql)
      ? [[{ id: 4, username: "bqt", role: "BQT", token_version: 0 }], []]
      : [[], []],
  );
  await server(async (base) => {
    const result = await fetch(base + "/api/fees/rates?page=1&pageSize=20", {
      headers: {
        Authorization:
          "Bearer " +
          signToken({ id: 4, username: "bqt", role: "BQT", token_version: 0 }),
      },
    });
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), {
      success: true,
      items: [],
      pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
    });
  });
});
test("S2 HTTP blocks account mutations when ADMIN has temporary password", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM users/i.test(sql))
      return [
        [
          {
            id: 1,
            username: "admin",
            role: "ADMIN",
            account_status: "ACTIVE",
            must_change_password: 1,
            token_version: 0,
          },
        ],
        [],
      ];
    throw new Error("Temporary password mutations must not reach business SQL");
  });
  await server(async (base) => {
    const token = signToken({
      id: 1,
      username: "admin",
      role: "ADMIN",
      token_version: 0,
    });
    for (const [method, path] of [
      ["PATCH", "/api/accounts/2/role"],
      ["POST", "/api/accounts"],
    ]) {
      const result = await fetch(base + path, {
        method,
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: "{}",
      });
      assert.equal(result.status, 403, `${method} ${path}`);
      assert.equal((await result.json()).success, false);
    }
  });
});
