import test from "node:test";
import assert from "node:assert/strict";
import { pool } from "../config/database.js";
import { issueAccount, resetStaffPassword } from "../services/accountService.js";
import {
  saveApartment,
  editApartment,
  removeApartment,
} from "../services/apartmentService.js";
import {
  approveResidentAccount,
  getMyResidence,
  issueResidentAccount,
  registerResidentAccount,
  removeResidentAccount,
  resetResidentPassword,
} from "../services/residentAccountService.js";
import { getCollectionSummary } from "../services/reportService.js";
import { getResidentBills } from "../services/residentBillingService.js";
import { getApartmentPaymentHistory } from "../services/paymentService.js";

test("Task 3 Audit & RBAC: issueAccount & resetStaffPassword enforce allow(actor), record audit_logs without secrets, and map ER_DUP_ENTRY to 409", async (t) => {
  await assert.rejects(
    issueAccount(
      { username: "newstaff", fullName: "Staff", password: "password123" },
      { id: 2, role: "BQT" },
    ),
    { statusCode: 403 },
  );
  await assert.rejects(
    resetStaffPassword(2, "", { id: 1, role: "ADMIN", mustChangePassword: true }),
    { statusCode: 403 },
  );

  const audits = [];
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      if (/WHERE username = \?/i.test(sql)) return [[], []];
      if (/INSERT INTO users/i.test(sql)) return [{ insertId: 12 }, []];
      if (/SELECT \*\s+FROM users\s+WHERE id = \?/i.test(sql)) {
        return [[{ id: 2, username: "bqt01", full_name: "BQT", role: "BQT" }], []];
      }
      if (/UPDATE users[\s\S]*SET password_hash/i.test(sql)) return [{ affectedRows: 1 }, []];
      if (/SET failed_login_attempts = 0/i.test(sql)) return [{ affectedRows: 1 }, []];
      if (/INSERT INTO audit_logs/i.test(sql)) {
        audits.push({
          actorId: params[0],
          action: params[1],
          entityType: params[2],
          entityId: params[3],
          afterData: params[5],
        });
        return [{ insertId: audits.length }, []];
      }
      return [[], []];
    },
  }));

  const created = await issueAccount(
    { username: "ketoan99", fullName: "Kế Toán 99", password: "secretPassword99", role: "ACCOUNTANT" },
    { id: 1, role: "ADMIN" },
  );
  assert.equal(created.id, 12);
  assert.equal(audits.length, 1);
  assert.equal(audits[0].entityType, "USER_ROLE");
  assert.equal(audits[0].action, "CREATE");
  assert.ok(!String(audits[0].afterData).includes("secretPassword99"));

  const reset = await resetStaffPassword(2, "TempPass99", { id: 1, role: "ADMIN" });
  assert.equal(reset.mustChangePassword, true);
  assert.equal(audits.length, 2);
  assert.ok(!String(audits[1].afterData).includes("TempPass99"));

  // ER_DUP_ENTRY race returns 409 instead of 500
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql) => {
      if (/WHERE username = \?/i.test(sql)) return [[], []];
      if (/INSERT INTO users/i.test(sql)) {
        const err = new Error("Duplicate entry");
        err.code = "ER_DUP_ENTRY";
        throw err;
      }
      return [[], []];
    },
  }));
  await assert.rejects(
    issueAccount(
      { username: "dupuser", fullName: "Dup User", password: "password123" },
      { id: 1, role: "ADMIN" },
    ),
    { statusCode: 409 },
  );
});

test("Task 3 Audit & 409: apartment & resident-account mutations write atomic audit_logs when actor is provided and convert ER_DUP_ENTRY to 409", async (t) => {
  await assert.rejects(
    saveApartment({ roomNumber: "301", area: 70 }, { id: 3, role: "TREASURER" }),
    { statusCode: 403 },
  );

  const audits = [];
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      if (/WHERE room_number = \?/i.test(sql)) return [[], []];
      if (/INSERT INTO apartments/i.test(sql)) return [{ insertId: 31 }, []];
      if (/FROM apartments[\s\S]*WHERE id = \?/i.test(sql)) {
        return [[{ id: 31, room_number: "301", area: "70.00", created_at: new Date(), updated_at: new Date() }], []];
      }
      if (/UPDATE apartments/i.test(sql)) return [{ affectedRows: 1 }, []];
      if (/COUNT\(\*\) AS n/i.test(sql)) return [[{ n: 0 }], []];
      if (/DELETE FROM apartments/i.test(sql)) return [{ affectedRows: 1 }, []];
      if (/INSERT INTO audit_logs/i.test(sql)) {
        audits.push({ action: params[1], entityType: params[2], entityId: params[3] });
        return [{ insertId: audits.length }, []];
      }
      return [[], []];
    },
  }));

  await saveApartment({ roomNumber: "301", area: 70 }, { id: 1, role: "ADMIN" });
  await editApartment(31, { roomNumber: "301", area: 75 }, { id: 1, role: "ADMIN" });
  await removeApartment(31, { id: 1, role: "ADMIN" });
  assert.deepEqual(
    audits.map((a) => `${a.entityType}:${a.action}`),
    ["APARTMENT:CREATE", "APARTMENT:UPDATE", "APARTMENT:DELETE"],
  );

  // Resident account mutations with actor write audit_logs
  const resAudits = [];
  let resAccountStatus = "PENDING";
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM residents r[\s\S]*WHERE r\.id = \?/i.test(sql)) {
      return [[{ id: 10, full_name: "Cư Dân A", relationship_to_head: "Chủ hộ", current_status: "Thường trú", room_number: "050" }], []];
    }
    if (/FROM residents\s+WHERE id IN/i.test(sql)) {
      return [[{ id: 10, current_status: "Thường trú", status_start_date: null, status_end_date: null }], []];
    }
    if (/FROM residency_events/i.test(sql)) return [[], []];
    if (/WHERE resident_id = \?/i.test(sql)) return [[], []];
    if (/WHERE username = \?/i.test(sql)) return [[], []];
    if (/SELECT \*\s+FROM users\s+WHERE id = \?/i.test(sql)) {
      return [[{ id: 88, username: "cudan88", role: "RESIDENT", resident_id: 10, account_status: resAccountStatus }], []];
    }
    return [[], []];
  });
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      if (/SELECT \*\s+FROM users\s+WHERE id = \?/i.test(sql)) {
        return [[{ id: 88, username: "cudan88", role: "RESIDENT", resident_id: 10, account_status: resAccountStatus }], []];
      }
      if (/FROM residents[\s\S]*WHERE id = \?/i.test(sql)) {
        return [[{ id: 10, current_status: "Thường trú", status_start_date: null, status_end_date: null }], []];
      }
      if (/FROM residency_events/i.test(sql)) return [[], []];
      if (/INSERT INTO users/i.test(sql)) return [{ insertId: 88 }, []];
      if (/UPDATE users/i.test(sql)) {
        if (/account_status\s*=\s*'ACTIVE'/i.test(sql)) resAccountStatus = "ACTIVE";
        return [{ affectedRows: 1 }, []];
      }
      if (/DELETE FROM users/i.test(sql)) return [{ affectedRows: 1 }, []];
      if (/INSERT INTO audit_logs/i.test(sql)) {
        resAudits.push({ action: params[1], entityType: params[2], afterData: params[5] });
        return [{ insertId: resAudits.length }, []];
      }
      return [[], []];
    },
  }));

  await issueResidentAccount({ residentId: 10, username: "cudan88", password: "password123" }, { id: 1, role: "BQT" });
  await approveResidentAccount(88, { id: 1, role: "BQT" });
  await resetResidentPassword(88, "NewTemp88", { id: 1, role: "BQT" });
  await removeResidentAccount(88, { id: 1, role: "BQT" });
  assert.equal(resAudits.length, 4);
  assert.ok(resAudits.every((a) => !String(a.afterData || "").includes("NewTemp88")));

  // registerResidentAccount ER_DUP_ENTRY -> 409
  t.mock.method(pool, "query", async (sql) => {
    if (/LOWER\(TRIM\(a\.room_number\)\)/i.test(sql)) {
      return [[{ id: 10, full_name: "Cư Dân A", birth_date: "1990-05-15", relationship_to_head: "Chủ hộ", current_status: "Thường trú", room_number: "050" }], []];
    }
    if (/FROM residents\s+WHERE id IN/i.test(sql)) {
      return [[{ id: 10, current_status: "Thường trú", status_start_date: null, status_end_date: null }], []];
    }
    if (/FROM residency_events/i.test(sql)) return [[], []];
    if (/WHERE resident_id = \?/i.test(sql)) return [[], []];
    if (/WHERE username = \?/i.test(sql)) return [[], []];
    if (/INSERT INTO users/i.test(sql)) {
      const err = new Error("Duplicate entry for key 'users.uq_users_resident'");
      err.code = "ER_DUP_ENTRY";
      throw err;
    }
    return [[], []];
  });
  await assert.rejects(
    registerResidentAccount({
      roomNumber: "050",
      fullName: "Cư Dân A",
      birthDate: "1990-05-15",
      username: "cudan_dup",
      password: "password123",
    }),
    { statusCode: 409 },
  );
});

test("Task 3 Consistency: getMyResidence returns headName=null when head moved out, reportService validates apartment/household mismatch, getResidentBills filters ISSUED on status, payment history bills include .period", async (t) => {
  // 1. getMyResidence when head moved out
  t.mock.method(pool, "query", async (sql) => {
    if (/WHERE u\.id = \?\s+AND u\.role = 'RESIDENT'/i.test(sql)) {
      return [[{
        resident_id: 102,
        household_id: 10,
        full_name: "Nguyễn Minh Khôi",
        birth_date: "2015-10-12",
        cccd: "",
        relationship_to_head: "Con",
        current_status: "Thường trú",
        apartment_id: 1,
        room_number: "050",
        area: "60.00",
      }], []];
    }
    if (/WHERE r\.household_id = \?/i.test(sql) && /FROM residents r/i.test(sql)) {
      return [[
        { id: 100, full_name: "Chủ Hộ Cũ", birth_date: "1985-05-15", cccd: "001085012345", relationship_to_head: "Chủ hộ", current_status: "Chuyển đi", status_start_date: "2026-11-01", status_end_date: null },
        { id: 102, full_name: "Nguyễn Minh Khôi", birth_date: "2015-10-12", cccd: "", relationship_to_head: "Con", current_status: "Thường trú", status_start_date: null, status_end_date: null },
      ], []];
    }
    if (/FROM residency_events e/i.test(sql)) return [[], []];
    return [[], []];
  });
  const residence = await getMyResidence({ id: 99, role: "RESIDENT" });
  assert.equal(residence.headName, null);

  // 2. reportService validates apartmentId vs householdId mismatch
  t.mock.method(pool, "query", async (sql) => {
    if (/SELECT apartment_id FROM households/i.test(sql)) return [[{ apartment_id: 999 }], []];
    return [[], []];
  });
  await assert.rejects(
    getCollectionSummary({ mode: "period", period: "2026-12", apartmentId: 1, householdId: 10 }, { id: 1, role: "ACCOUNTANT" }),
    { statusCode: 400 },
  );

  // 3. getResidentBills with status=UNPAID adds lifecycle_status='ISSUED'
  let seenBillSql = "";
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM users u JOIN residents r/i.test(sql)) {
      return [[{ id: 102, household_id: 10, current_status: "Thường trú", status_start_date: null, status_end_date: null }], []];
    }
    if (/FROM residency_events/i.test(sql)) return [[], []];
    if (/SELECT COUNT\(\*\) n FROM \(SELECT \* FROM apartment_bills/i.test(sql)) {
      seenBillSql = sql;
      return [[{ n: 0 }], []];
    }
    if (/COALESCE\(SUM\(total_due\)/i.test(sql)) return [[{ due: 0, paid: 0, debt: 0 }], []];
    return [[], []];
  });
  await getResidentBills({ id: 99, role: "RESIDENT" }, { status: "UNPAID" });
  assert.match(seenBillSql, /lifecycle_status='ISSUED'/);

  // 4. getApartmentPaymentHistory sets .period on bills
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM apartments WHERE id=\?/i.test(sql)) return [[{ id: 1, room_number: "050", area: "60.00" }], []];
    if (/FROM apartment_bills WHERE/i.test(sql)) {
      return [[{ id: 5, period_code: "2026-12", total_due: "810000", debt_amount: "810000", lifecycle_status: "ISSUED", status: "UNPAID" }], []];
    }
    return [[], []];
  });
  const history = await getApartmentPaymentHistory(1, { id: 1, role: "ACCOUNTANT" }, {});
  assert.equal(history.bills[0].period, "2026-12");
});
