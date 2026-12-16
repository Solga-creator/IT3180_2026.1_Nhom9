import test from "node:test";
import assert from "node:assert/strict";
import { pool } from "../config/database.js";
import { requireAuth, signToken } from "../middlewares/auth.js";
import { createRateLimiter } from "../middlewares/rateLimit.js";
import { validatePasswordChange } from "../validators/authValidation.js";
import { validateAccountIssue } from "../validators/accountValidation.js";
import { getCollectionSummary } from "../services/reportService.js";
import {
  approveResidentAccount,
  getMyResidence,
  registerResidentAccount,
  resetResidentPassword,
} from "../services/residentAccountService.js";
import { resetStaffPassword } from "../services/accountService.js";
import { getBillNotice } from "../services/billingService.js";
import { getCampaigns } from "../services/campaignService.js";
import { addResident, editResident } from "../services/residentService.js";
import {
  escapeLike,
  pagination,
  sanitizeExcelCell,
  date as parseDate,
} from "../helpers/financial.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import { feeCalculationContext } from "../strategies/feeCalculationStrategy.js";

test("Review Hardening: validatePasswordChange blocks reusing currentPassword and >72 chars; accountValidation caps length", () => {
  assert.equal(
    validatePasswordChange("Temp1234", "Temp1234"),
    "Mật khẩu mới phải khác mật khẩu hiện tại.",
  );
  assert.equal(
    validatePasswordChange("Temp1234", "a".repeat(73)),
    "Mật khẩu mới tối đa 72 ký tự.",
  );
  assert.equal(
    validateAccountIssue("u".repeat(51), "Nguyen Van A", "123456"),
    "Tên đăng nhập tối đa 50 ký tự.",
  );
  assert.equal(
    validateAccountIssue("staff01", "A".repeat(121), "123456"),
    "Họ tên tối đa 120 ký tự.",
  );
});

test("Review Hardening: reportService splits billCount for SERVICE_FEE vs MANAGEMENT_FEE and emits generatedAt", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM fee_payments fp/i.test(sql)) {
      return [[{ s: "100000", m: "0", s_n: 1, m_n: 0 }], []];
    }
    if (/FROM voluntary_contributions v/i.test(sql)) {
      return [[], []];
    }
    return [[], []];
  });

  const summary = await getCollectionSummary(
    { mode: "period", period: "2026-12" },
    { id: 1, role: "ADMIN" },
  );
  assert.equal(summary.mandatory.items[0].feeCode, "SERVICE_FEE");
  assert.equal(summary.mandatory.items[0].billCount, 1);
  assert.equal(summary.mandatory.items[1].feeCode, "MANAGEMENT_FEE");
  assert.equal(summary.mandatory.items[1].billCount, 0);
  assert.ok(summary.generatedAt && !Number.isNaN(Date.parse(summary.generatedAt)));
});

test("Review Hardening: getMyResidence filters out moved-out former tenants from residencyHistory", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (/WHERE u\.id = \?\s+AND u\.role = 'RESIDENT'/i.test(sql)) {
      return [[{
        resident_id: 202,
        household_id: 20,
        head_resident_id: 202,
        full_name: "Người Thuê Mới",
        birth_date: "1995-03-10",
        cccd: "001095000202",
        relationship_to_head: "Chủ hộ",
        current_status: "Thường trú",
        apartment_id: 2,
        room_number: "202",
        area: "75.00",
      }], []];
    }
    if (/WHERE r\.household_id = \?/i.test(sql) && /FROM residents r/i.test(sql)) {
      return [[
        {
          id: 201,
          full_name: "Chủ Cũ Đã Chuyển Đi",
          birth_date: "1980-01-01",
          cccd: "001080000201",
          relationship_to_head: "Khác",
          current_status: "Chuyển đi",
          status_start_date: "2026-01-01",
          status_end_date: null,
        },
        {
          id: 202,
          full_name: "Người Thuê Mới",
          birth_date: "1995-03-10",
          cccd: "001095000202",
          relationship_to_head: "Chủ hộ",
          current_status: "Thường trú",
          status_start_date: null,
          status_end_date: null,
        },
      ], []];
    }
    if (/FROM residency_events e/i.test(sql)) {
      return [[
        { id: 1, resident_id: 201, full_name: "Chủ Cũ Đã Chuyển Đi", status: "Chuyển đi", start_date: "2026-01-01", end_date: null },
        { id: 2, resident_id: 202, full_name: "Người Thuê Mới", status: "Chuyển đến", start_date: "2026-06-01", end_date: null },
      ], []];
    }
    return [[], []];
  });

  const res = await getMyResidence({ id: 20, role: "RESIDENT" });
  assert.equal(res.headName, "Người Thuê Mới");
  assert.equal(res.residencyHistory.length, 1);
  assert.equal(res.residencyHistory[0].residentName, "Người Thuê Mới");
});

test("Review Hardening: requireAuth propagates DB errors instead of 401 and blocks moved-out RESIDENT with 403", async (t) => {
  const token = signToken({ id: 5, username: "cudan", role: "RESIDENT", token_version: 0 });

  // 1. DB error should throw instead of returning 401
  t.mock.method(pool, "query", async () => {
    throw new Error("ECONNREFUSED");
  });
  const req1 = { headers: { authorization: `Bearer ${token}` } };
  const res1 = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json() { return this; } };
  await assert.rejects(requireAuth(req1, res1, () => {}), /ECONNREFUSED/);

  // 2. Moved-out RESIDENT with valid JWT gets 403
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM users/i.test(sql)) {
      return [[{ id: 5, username: "cudan", role: "RESIDENT", resident_id: 50, account_status: "ACTIVE", token_version: 0 }], []];
    }
    if (/FROM residents\s+WHERE id IN/i.test(sql)) {
      return [[{ id: 50, current_status: "Chuyển đi", status_start_date: "2026-01-01", status_end_date: null }], []];
    }
    if (/FROM residency_events/i.test(sql)) return [[], []];
    return [[], []];
  });
  const res2 = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  let calledNext = false;
  await requireAuth(req1, res2, () => { calledNext = true; });
  assert.equal(calledNext, false);
  assert.equal(res2.statusCode, 403);
});

test("Review Hardening: getBillNotice checks residentHousehold before bill lookup (no 404/403 ID oracle)", async (t) => {
  let queriedBill = false;
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM users u JOIN residents r/i.test(sql)) {
      return [[{ id: 50, household_id: 501, current_status: "Chuyển đi", status_start_date: "2026-01-01", status_end_date: null }], []];
    }
    if (/FROM residency_events/i.test(sql)) return [[], []];
    if (/FROM apartment_bills/i.test(sql)) {
      queriedBill = true;
      return [[], []];
    }
    return [[], []];
  });

  await assert.rejects(
    getBillNotice(999999, { id: 5, role: "RESIDENT" }),
    { statusCode: 403 },
  );
  assert.equal(queriedBill, false);
});

test("Review Hardening: createResident blocks non-head member when existing household lost its head; updateResidentById blocks moved-out head", async (t) => {
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    rollback: async () => {},
    commit: async () => {},
    release: () => {},
    query: async (sql) => {
      if (/FROM apartments/i.test(sql)) return [[{ id: 2 }], []];
      if (/FROM households/i.test(sql)) return [[{ id: 20, head_resident_id: 201 }], []];
      if (/FROM residents[\s\S]*WHERE household_id = \?/i.test(sql)) {
        return [[{
          id: 201,
          relationship_to_head: "Chủ hộ",
          current_status: "Chuyển đi",
          status_start_date: "2026-01-01",
          status_end_date: null,
        }], []];
      }
      if (/FROM residency_events/i.test(sql)) return [[], []];
      return [[], []];
    },
  }));

  await assert.rejects(
    addResident({
      apartmentId: 2,
      fullName: "Nguyễn Văn Con",
      birthDate: "2010-05-05",
      relationship: "Con",
    }),
    { statusCode: 400, message: "Hãy thêm chủ hộ trước khi thêm nhân khẩu." },
  );

  // updateResidentById blocks moved-out resident even if old relationship_to_head === "Chủ hộ"
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    rollback: async () => {},
    commit: async () => {},
    release: () => {},
    query: async (sql) => {
      if (/SELECT id, household_id, relationship_to_head/i.test(sql)) {
        return [[{
          id: 201,
          household_id: 20,
          relationship_to_head: "Chủ hộ",
          full_name: "Cũ",
          birth_date: "1980-01-01",
          cccd: null,
          current_status: "Chuyển đi",
          status_start_date: "2026-01-01",
          status_end_date: null,
        }], []];
      }
      if (/SELECT id, head_resident_id/i.test(sql)) {
        return [[{ id: 20, head_resident_id: 202 }], []];
      }
      if (/FROM residency_events/i.test(sql)) return [[], []];
      return [[], []];
    },
  }));

  await assert.rejects(
    editResident(201, {
      fullName: "Cũ",
      birthDate: "1980-01-01",
      cccd: "",
      relationship: "Chủ hộ",
    }),
    { statusCode: 400 },
  );
});

test("Review Hardening: approveResidentAccount rejects already ACTIVE account with 409; registerResidentAccount rejects wrong birthDate with generic 400", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (/SELECT \*\s+FROM users\s+WHERE id = \?/i.test(sql)) {
      return [[{ id: 88, username: "cudan88", role: "RESIDENT", resident_id: 10, account_status: "ACTIVE" }], []];
    }
    if (/LOWER\(TRIM\(a\.room_number\)\)/i.test(sql)) {
      return [[{ id: 10, full_name: "Nguyễn Văn An", birth_date: "1985-05-15", room_number: "050" }], []];
    }
    return [[], []];
  });

  await assert.rejects(
    approveResidentAccount(88, { id: 1, role: "ADMIN" }),
    { statusCode: 409 },
  );

  await assert.rejects(
    registerResidentAccount({
      roomNumber: "050",
      fullName: "Nguyễn Văn An",
      birthDate: "1999-01-01",
      username: "attacker",
      password: "password123",
    }),
    { statusCode: 400 },
  );
});

test("Review Hardening: Excel formula neutralization, LIKE escaping, campaign filter validation, fee strategy integer check, rateLimit, domainEventBus isolation", async () => {
  assert.equal(sanitizeExcelCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(sanitizeExcelCell("+SUM(A1:A2)"), "'+SUM(A1:A2)");
  assert.equal(sanitizeExcelCell("@foo"), "'@foo");
  assert.equal(sanitizeExcelCell("Nguyễn Văn An"), "Nguyễn Văn An");
  assert.equal(escapeLike("KHUYEN_HOC%100\\"), "KHUYEN\\_HOC\\%100\\\\");

  assert.throws(() => parseDate("0000-01-01"), { statusCode: 400 });
  assert.throws(() => pagination({ page: 999999999, pageSize: 20 }), { statusCode: 400 });
  assert.throws(
    () => feeCalculationContext.calculateFee("SERVICE_FEE", 60, 4000.5),
    { statusCode: 400 },
  );
  await assert.rejects(
    getCampaigns({ status: "CLOSED", activeOnly: "true" }, { id: 1, role: "ADMIN" }),
    { statusCode: 400 },
  );

  // domainEventBus isolates throwing handlers
  let secondCalled = false;
  const unsub1 = domainEventBus.subscribe("TEST_ISO", () => {
    throw new Error("boom");
  });
  const unsub2 = domainEventBus.subscribe("TEST_ISO", () => {
    secondCalled = true;
    return "ok";
  });
  try {
    const out = await domainEventBus.publish("TEST_ISO", {});
    assert.equal(secondCalled, true);
    assert.equal(out.length, 2);
  } finally {
    unsub1();
    unsub2();
  }

  // rateLimit enforces 429
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2, forceInTest: true });
  let passed = 0;
  let blockedStatus = 0;
  const req = { ip: "127.0.0.1" };
  const res = {
    headers: {},
    set(k, v) { this.headers[k] = v; },
    status(c) { blockedStatus = c; return this; },
    json() { return this; },
  };
  limiter(req, res, () => { passed += 1; });
  limiter(req, res, () => { passed += 1; });
  limiter(req, res, () => { passed += 1; });
  assert.equal(passed, 2);
  assert.equal(blockedStatus, 429);
});

test("Task 4 Security: rateLimit caps buckets, requireAuth blocks unlinked RESIDENT, password resets enforce 72-char/non-blank/active residency, registerResidentAccount hides DOB 409 oracle", async (t) => {
  // 1. rateLimit caps maxBuckets by evicting oldest key
  const bounded = createRateLimiter({
    windowMs: 60_000,
    max: 1,
    maxBuckets: 2,
    forceInTest: true,
  });
  const makeRes = () => ({
    statusCode: 200,
    set() {},
    status(c) { this.statusCode = c; return this; },
    json() { return this; },
  });
  let k1SecondPassed = false;
  bounded({ ip: "1.1.1.1" }, makeRes(), () => {});
  bounded({ ip: "2.2.2.2" }, makeRes(), () => {});
  bounded({ ip: "3.3.3.3" }, makeRes(), () => {}); // evicts 1.1.1.1
  bounded({ ip: "1.1.1.1" }, makeRes(), () => { k1SecondPassed = true; });
  assert.equal(k1SecondPassed, true, "oldest bucket should have been evicted at maxBuckets");

  // 2. requireAuth blocks RESIDENT with resident_id = null
  const token = signToken({ id: 77, username: "orphan", role: "RESIDENT", token_version: 0 });
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM users\s+WHERE id = \?/i.test(sql)) {
      return [[{ id: 77, username: "orphan", role: "RESIDENT", resident_id: null, account_status: "ACTIVE", token_version: 0 }], []];
    }
    return [[], []];
  });
  const orphanRes = makeRes();
  let orphanNext = false;
  await requireAuth(
    { headers: { authorization: `Bearer ${token}` } },
    orphanRes,
    () => { orphanNext = true; },
  );
  assert.equal(orphanNext, false);
  assert.equal(orphanRes.statusCode, 403);

  // 3. resetStaffPassword / resetResidentPassword reject >72 chars & whitespace-only
  await assert.rejects(
    resetStaffPassword(2, "   ", { id: 1, role: "ADMIN" }),
    { statusCode: 400 },
  );
  await assert.rejects(
    resetStaffPassword(2, "a".repeat(73), { id: 1, role: "ADMIN" }),
    { statusCode: 400 },
  );
  await assert.rejects(
    resetResidentPassword(88, "   ", { id: 1, role: "ADMIN" }),
    { statusCode: 400 },
  );
  await assert.rejects(
    resetResidentPassword(88, "a".repeat(73), { id: 1, role: "ADMIN" }),
    { statusCode: 400 },
  );

  // 4. resetResidentPassword rejects PENDING and moved-out residents
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM users\s+WHERE id = \?/i.test(sql)) {
      return [[{ id: 88, username: "pending_res", role: "RESIDENT", resident_id: 10, account_status: "PENDING" }], []];
    }
    return [[], []];
  });
  await assert.rejects(
    resetResidentPassword(88, "ValidPass1", { id: 1, role: "ADMIN" }),
    { statusCode: 409 },
  );

  t.mock.method(pool, "query", async (sql) => {
    if (/FROM users\s+WHERE id = \?/i.test(sql)) {
      return [[{ id: 89, username: "moved_res", role: "RESIDENT", resident_id: 11, account_status: "ACTIVE" }], []];
    }
    if (/FROM residents\s+WHERE id IN/i.test(sql)) {
      return [[{ id: 11, current_status: "Chuyển đi", status_start_date: null, status_end_date: null }], []];
    }
    if (/FROM residency_events/i.test(sql)) return [[], []];
    return [[], []];
  });
  await assert.rejects(
    resetResidentPassword(89, "ValidPass1", { id: 1, role: "ADMIN" }),
    { statusCode: 403 },
  );

  // 5. registerResidentAccount returns generic 400 (not 409) when active resident already has account
  t.mock.method(pool, "query", async (sql) => {
    if (/LOWER\(TRIM\(a\.room_number\)\)/i.test(sql)) {
      return [[{ id: 10, full_name: "Nguyễn Văn An", birth_date: "1985-05-15", room_number: "050" }], []];
    }
    if (/FROM residents\s+WHERE id IN/i.test(sql)) {
      return [[{ id: 10, current_status: "Thường trú", status_start_date: null, status_end_date: null }], []];
    }
    if (/FROM residency_events/i.test(sql)) return [[], []];
    if (/WHERE resident_id = \?/i.test(sql)) {
      return [[{ id: 500, username: "existing" }], []];
    }
    return [[], []];
  });
  await assert.rejects(
    registerResidentAccount({
      roomNumber: "050",
      fullName: "Nguyễn Văn An",
      birthDate: "1985-05-15",
      username: "probe_user",
      password: "password123",
    }),
    { statusCode: 400 },
  );
});

test("Final Review Fix #1: households STORED generated column uses ON DELETE RESTRICT (MySQL 8 compatible) and empty apartment delete clears empty households", async () => {
  const fs = await import("node:fs");
  const dbSrc = fs.readFileSync(new URL("../config/database.js", import.meta.url), "utf8");
  const householdsCreate = dbSrc.match(/CREATE TABLE IF NOT EXISTS households[\s\S]*?\)\s*`/);
  assert.ok(householdsCreate, "households CREATE TABLE block must exist");
  assert.ok(
    !/ON DELETE CASCADE/i.test(householdsCreate[0]),
    "households CREATE TABLE must not combine STORED generated active_apartment_id with ON DELETE CASCADE (MySQL 8 ERROR 3104)",
  );
  assert.match(
    householdsCreate[0],
    /ON DELETE RESTRICT/i,
    "fk_households_apartment must use ON DELETE RESTRICT",
  );
  const fkMigrateIdx = dbSrc.indexOf("fk_households_apartment");
  const fkUpgradeIdx = dbSrc.indexOf("DELETE_RULE");
  const addColIdx = dbSrc.indexOf("ADD COLUMN active_apartment_id");
  assert.ok(fkMigrateIdx !== -1 && fkUpgradeIdx !== -1 && addColIdx !== -1);
  assert.ok(
    fkUpgradeIdx < addColIdx,
    "fk_households_apartment CASCADE->RESTRICT upgrade must run before ADD COLUMN active_apartment_id",
  );
  assert.match(
    dbSrc,
    /ADD COLUMN active_apartment_id[\s\S]*?VIRTUAL/i,
    "ALTER TABLE ADD COLUMN active_apartment_id must use VIRTUAL (TiDB Cloud rejects ALTER TABLE ADD STORED generated column with errno 3106)",
  );

  const aptRepoSrc = fs.readFileSync(
    new URL("../repositories/apartmentRepository.js", import.meta.url),
    "utf8",
  );
  assert.match(
    aptRepoSrc,
    /DELETE FROM households\s+WHERE apartment_id = \?[\s\S]*DELETE FROM apartments/,
    "deleteEmptyApartmentById must delete empty household rows before DELETE FROM apartments under ON DELETE RESTRICT",
  );
});

test("Tenant turnover guard: editResident rejects residents in CLOSED households with 409", async (t) => {
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    rollback: async () => {},
    commit: async () => {},
    release: () => {},
    query: async (sql) => {
      if (/SELECT id, household_id, relationship_to_head/i.test(sql)) {
        return [[{ id: 301, household_id: 30, relationship_to_head: "Chủ hộ" }], []];
      }
      if (/SELECT id, head_resident_id/i.test(sql)) {
        return [[{ id: 30, head_resident_id: 301, status: "CLOSED" }], []];
      }
      return [[], []];
    },
  }));

  await assert.rejects(
    editResident(301, {
      fullName: "Hộ Cũ",
      birthDate: "1980-01-01",
      cccd: "",
      relationship: "Chủ hộ",
    }),
    { statusCode: 409 },
  );
});
