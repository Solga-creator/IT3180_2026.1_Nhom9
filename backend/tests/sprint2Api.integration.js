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
      currentRate: null,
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
      ["PATCH", "/api/auth/profile"],
      ["GET", "/api/residents"],
      ["GET", "/api/residents/export?status=Th%C6%B0%E1%BB%9Dng%20tr%C3%BA"],
      ["GET", "/api/accounts"],
    ]) {
      const result = await fetch(base + path, {
        method,
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        ...(method === "GET" ? {} : { body: "{}" }),
      });
      assert.equal(result.status, 403, `${method} ${path}`);
      assert.equal((await result.json()).success, false);
    }

    // GET /api/auth/me and POST /api/auth/password remain accessible so the user can rotate temporary password
    const meRes = await fetch(base + "/api/auth/me", {
      headers: { Authorization: "Bearer " + token },
    });
    assert.equal(meRes.status, 200);

    const pwRes = await fetch(base + "/api/auth/password", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ currentPassword: "", newPassword: "" }),
    });
    assert.equal(pwRes.status, 400);
  });
});

test("S2 HTTP blocks GET /api/auth/residence when RESIDENT has temporary password", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM users/i.test(sql))
      return [
        [
          {
            id: 5,
            username: "cudan050",
            role: "RESIDENT",
            account_status: "ACTIVE",
            must_change_password: 1,
            token_version: 0,
          },
        ],
        [],
      ];
    throw new Error("Temporary password resident reads must not reach business SQL");
  });
  await server(async (base) => {
    const token = signToken({
      id: 5,
      username: "cudan050",
      role: "RESIDENT",
      token_version: 0,
    });
    const res = await fetch(base + "/api/auth/residence", {
      headers: { Authorization: "Bearer " + token },
    });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).success, false);
  });
});


test("S2 HTTP GET /api/me/bills/:billId/notice returns notice with priorPeriodsDebt for RESIDENT and blocks ADMIN with 403", async (t) => {
  t.mock.method(pool, "query", async (sql, params = []) => {
    if (/FROM users\s+WHERE id = \?/i.test(sql) || /FROM users WHERE id=\?/i.test(sql)) {
      const uid = Number(params[0]);
      if (uid === 1) {
        return [[{ id: 1, username: "admin", role: "ADMIN", account_status: "ACTIVE", token_version: 0 }], []];
      }
      return [[{ id: 5, username: "cudan050", role: "RESIDENT", resident_id: 50, account_status: "ACTIVE", token_version: 0 }], []];
    }
    if (/FROM residents\s+WHERE id IN/i.test(sql)) {
      return [[{ id: 50, current_status: "Thường trú", status_start_date: null, status_end_date: null }], []];
    }
    if (/FROM apartment_bills WHERE id=\?/i.test(sql)) {
      return [[{
        id: 101,
        period_code: "2026-12",
        apartment_id: 50,
        household_id: 501,
        room_number_snapshot: "050",
        payer_name_snapshot: "Nguyễn Văn An",
        area_snapshot: "60.00",
        service_unit_price: "6000",
        management_unit_price: "7500",
        service_fee: "360000",
        management_fee: "450000",
        total_due: "810000",
        service_paid: "0",
        management_paid: "0",
        total_paid: "0",
        debt_amount: "810000",
        status: "UNPAID",
        lifecycle_status: "ISSUED",
        revision: 1,
      }], []];
    }
    if (/FROM users u JOIN residents r/i.test(sql)) {
      return [[{ id: 50, household_id: 501, current_status: "Thường trú", status_start_date: null, status_end_date: null }], []];
    }
    if (/FROM residency_events/i.test(sql)) return [[], []];
    if (/SELECT COALESCE\(SUM\(debt_amount\),0\) n FROM apartment_bills/i.test(sql)) {
      return [[{ n: "250000" }], []];
    }
    return [[], []];
  });

  await server(async (base) => {
    const residentToken = signToken({ id: 5, username: "cudan050", role: "RESIDENT", token_version: 0 });
    const adminToken = signToken({ id: 1, username: "admin", role: "ADMIN", token_version: 0 });

    const res = await fetch(base + "/api/me/bills/101/notice", {
      headers: { Authorization: "Bearer " + residentToken },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.notice.priorPeriodsDebt, 250000);
    assert.equal(body.notice.totalAccumulatedDebt, 1060000);

    const forbidden = await fetch(base + "/api/me/bills/101/notice", {
      headers: { Authorization: "Bearer " + adminToken },
    });
    assert.equal(forbidden.status, 403);
  });
});

test("Task 4 HTTP RBAC: GET /api/resident-accounts* rejects ACCOUNTANT/TREASURER with 403 and allows BQT; POST /api/auth/password checks auth before rate limit", async (t) => {
  t.mock.method(pool, "query", async (sql, params = []) => {
    if (/FROM users\s+WHERE id = \?/i.test(sql) || /FROM users WHERE id=\?/i.test(sql)) {
      const uid = Number(params[0]);
      if (uid === 2) return [[{ id: 2, username: "acc", role: "ACCOUNTANT", account_status: "ACTIVE", token_version: 0 }], []];
      if (uid === 3) return [[{ id: 3, username: "tre", role: "TREASURER", account_status: "ACTIVE", token_version: 0 }], []];
      return [[{ id: 4, username: "bqt", role: "BQT", account_status: "ACTIVE", token_version: 0 }], []];
    }
    return [[], []];
  });

  await server(async (base) => {
    const accToken = signToken({ id: 2, username: "acc", role: "ACCOUNTANT", token_version: 0 });
    const treToken = signToken({ id: 3, username: "tre", role: "TREASURER", token_version: 0 });
    const bqtToken = signToken({ id: 4, username: "bqt", role: "BQT", token_version: 0 });

    const r1 = await fetch(base + "/api/resident-accounts", {
      headers: { Authorization: "Bearer " + accToken },
    });
    assert.equal(r1.status, 403);

    const r2 = await fetch(base + "/api/resident-accounts/candidates", {
      headers: { Authorization: "Bearer " + treToken },
    });
    assert.equal(r2.status, 403);

    const r3 = await fetch(base + "/api/resident-accounts", {
      headers: { Authorization: "Bearer " + bqtToken },
    });
    assert.equal(r3.status, 200);

    const unauthPw = await fetch(base + "/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: "a", newPassword: "b" }),
    });
    assert.equal(unauthPw.status, 401);
  });
});
