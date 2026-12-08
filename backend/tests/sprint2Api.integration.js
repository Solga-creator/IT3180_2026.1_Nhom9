import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import app from "../app.js";
import { pool } from "../config/database.js";
import { signToken } from "../middlewares/auth.js";

const usersById = {
  1: { id: 1, username: "admin", full_name: "Admin", role: "ADMIN" },
  2: { id: 2, username: "ketoan", full_name: "Kế toán", role: "ACCOUNTANT" },
  3: { id: 3, username: "thuquy", full_name: "Thủ quỹ", role: "TREASURER" },
  4: { id: 4, username: "bqt", full_name: "Thành viên BQT", role: "BQT" },
  5: { id: 5, username: "cudan", full_name: "Cư dân", role: "RESIDENT" },
};

async function withServer(run) {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

test("US-018 & US-019 API: Chặn 401 khi thiếu token và chặn 403 khi sai vai trò RBAC", async (t) => {
  t.mock.method(pool, "query", async (sql, params) => {
    if (/FROM users\s+WHERE id = \?/i.test(sql)) {
      return [[usersById[params[0]]], []];
    }
    return [[], []];
  });

  const bqtHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${signToken(usersById[4])}`,
  };
  const residentHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${signToken(usersById[5])}`,
  };

  await withServer(async (base) => {
    // 401 without token
    const noAuthRes = await fetch(`${base}/api/fees/rates`);
    assert.equal(noAuthRes.status, 401);

    // RESIDENT blocked from staff endpoints (403)
    const residentRes = await fetch(`${base}/api/fees/rates`, { headers: residentHeaders });
    assert.equal(residentRes.status, 403);

    // BQT blocked from ADMIN-only endpoints (US-018, US-019)
    const roleRes = await fetch(`${base}/api/accounts/2/role`, {
      method: "PATCH",
      headers: bqtHeaders,
      body: JSON.stringify({ role: "ACCOUNTANT" }),
    });
    assert.equal(roleRes.status, 403);

    const auditRes = await fetch(`${base}/api/audit-logs`, { headers: bqtHeaders });
    assert.equal(auditRes.status, 403);

    // BQT blocked from ACCOUNTANT-only endpoints (US-006, US-008, US-014)
    const rateRes = await fetch(`${base}/api/fees/rates`, {
      method: "PUT",
      headers: bqtHeaders,
      body: JSON.stringify({ serviceFee: 6000, managementFee: 7500 }),
    });
    assert.equal(rateRes.status, 403);

    // BQT blocked from TREASURER-only endpoints (US-010, US-011)
    const payRes = await fetch(`${base}/api/payments`, {
      method: "POST",
      headers: bqtHeaders,
      body: JSON.stringify({
        apartmentBillId: 1,
        amount: 500000,
        paymentMethod: "CASH",
        payerName: "Nguyễn Văn A",
      }),
    });
    assert.equal(payRes.status, 403);
  });
});

test("Sprint 2 API: ACCOUNTANT xuất Excel báo cáo thu phí, ADMIN xem Audit Log và route /api/bills/unpaid không đụng :billId", async (t) => {
  t.mock.method(pool, "query", async (sql, params) => {
    if (/FROM users\s+WHERE id = \?/i.test(sql)) {
      return [[usersById[params[0]]], []];
    }
    if (/FROM apartment_bills ab/i.test(sql)) {
      return [[{
        id: 12,
        billing_period_id: 1,
        period_code: "2026-11",
        month: 11,
        year: 2026,
        apartment_id: 1,
        room_number: "050",
        household_id: 10,
        head_resident_name: "Nguyễn Văn A",
        area_snapshot: "60.00",
        total_due: "810000.00",
        total_paid: "500000.00",
        debt_amount: "310000.00",
        status: "PARTIAL",
      }], []];
    }
    if (/FROM apartment_bill_items abi/i.test(sql)) {
      return [[], []];
    }
    if (/FROM fee_types ft/i.test(sql)) {
      return [[
        { fee_type_id: 1, fee_code: "SERVICE_FEE", fee_name: "Phí dịch vụ", bill_count: 1, collected_amount: "222222" },
        { fee_type_id: 2, fee_code: "MANAGEMENT_FEE", fee_name: "Phí quản lý", bill_count: 1, collected_amount: "277778" },
      ], []];
    }
    if (/FROM fee_payments fp/i.test(sql)) {
      return [[{ total_collected: "500000" }], []];
    }
    if (/FROM voluntary_campaigns c/i.test(sql)) {
      return [[{ campaign_id: 1, fund_code: "KH2026", campaign_name: "Quỹ khuyến học", contribution_count: 1, collected_amount: "200000" }], []];
    }
    if (/FROM audit_logs al/i.test(sql)) {
      return [[{
        id: 1,
        actor_id: 3,
        actor_username: "thuquy",
        actor_full_name: "Thủ quỹ",
        actor_role: "TREASURER",
        action: "PAYMENT",
        entity_type: "FEE_PAYMENT",
        entity_id: 77,
        old_values: null,
        new_values: JSON.stringify({ amount: 500000 }),
        created_at: new Date(),
      }], []];
    }
    return [[], []];
  });

  const accountantHeaders = { Authorization: `Bearer ${signToken(usersById[2])}` };
  const adminHeaders = { Authorization: `Bearer ${signToken(usersById[1])}` };

  await withServer(async (base) => {
    const unpaidRes = await fetch(`${base}/api/bills/unpaid?period=2026-11`, {
      headers: accountantHeaders,
    });
    assert.equal(unpaidRes.status, 200);
    const unpaidJson = await unpaidRes.json();
    assert.equal(unpaidJson.bills.length, 1);
    assert.equal(unpaidJson.bills[0].debtAmount, 310000);

    const exportRes = await fetch(`${base}/api/reports/collections/export?period=2026-11`, {
      headers: accountantHeaders,
    });
    assert.equal(exportRes.status, 200);
    assert.match(exportRes.headers.get("content-type"), /spreadsheetml\.sheet/);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(await exportRes.arrayBuffer()));
    assert.equal(wb.worksheets.length, 3);
    assert.equal(wb.getWorksheet("Tổng hợp thu").getCell("C4").value, 700000);

    const auditRes = await fetch(`${base}/api/audit-logs?entity=FEE_PAYMENT`, {
      headers: adminHeaders,
    });
    assert.equal(auditRes.status, 200);
    const auditJson = await auditRes.json();
    assert.equal(auditJson.logs.length, 1);
    assert.equal(auditJson.logs[0].entityType, "FEE_PAYMENT");
  });
});
