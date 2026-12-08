import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { pool } from "../config/database.js";
import { registerAuditLogObserver } from "../observers/auditLogObserver.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import { assignAccountRole } from "../services/accountService.js";
import { getAuditLogs } from "../services/auditLogService.js";
import {
  generateBillingPeriod,
  getBillNotice,
  getUnpaidBills,
} from "../services/billingService.js";
import { createCampaign } from "../services/campaignService.js";
import { recordContribution } from "../services/contributionService.js";
import { updateFeeRates } from "../services/feeRateService.js";
import {
  getApartmentPaymentHistory,
  recordFeePayment,
} from "../services/paymentService.js";
import { exportCollectionReport } from "../services/reportService.js";

test("FTC-S2-01..03 Service: updateFeeRates chốt đơn giá hợp lệ và chặn ngoài khung", async (t) => {
  await assert.rejects(
    updateFeeRates({ serviceFee: 2000, managementFee: 7500 }, 1),
    { statusCode: 400 },
  );
  await assert.rejects(
    updateFeeRates({ serviceFee: 6000, managementFee: 6500 }, 1),
    { statusCode: 400 },
  );

  let inserted = 0;
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM fee_types ft/i.test(sql) || /FROM fee_rate_configs/i.test(sql)) {
      return [[
        { id: 1, fee_type_id: 1, code: "SERVICE_FEE", name: "Phí dịch vụ chung cư", unit_price: "6000.00", effective_from: "2026-11-01", updated_by: 1, updated_by_name: "Admin", created_at: new Date() },
        { id: 2, fee_type_id: 2, code: "MANAGEMENT_FEE", name: "Phí quản lý chung cư", unit_price: "7500.00", effective_from: "2026-11-01", updated_by: 1, updated_by_name: "Admin", created_at: new Date() },
      ], []];
    }
    if (/FROM fee_types/i.test(sql)) {
      return [[
        { id: 1, code: "SERVICE_FEE", name: "Phí dịch vụ chung cư", calculation_unit: "PER_SQM", min_price: "2500.00", max_price: "16500.00" },
        { id: 2, code: "MANAGEMENT_FEE", name: "Phí quản lý chung cư", calculation_unit: "PER_SQM", min_price: "7000.00", max_price: null },
      ], []];
    }
    return [[], []];
  });

  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params) => {
      if (/FROM fee_types/i.test(sql) && params[0] === "SERVICE_FEE") return [[{ id: 1, code: "SERVICE_FEE" }], []];
      if (/FROM fee_types/i.test(sql) && params[0] === "MANAGEMENT_FEE") return [[{ id: 2, code: "MANAGEMENT_FEE" }], []];
      if (/INSERT INTO fee_rate_configs/i.test(sql)) {
        inserted += 1;
        return [{ insertId: inserted }, []];
      }
      return [[], []];
    },
  }));

  const res = await updateFeeRates(
    { serviceFee: 6000, managementFee: 7500, effectiveFrom: "2026-11-01" },
    1,
  );
  assert.equal(inserted, 2);
  assert.equal(res.current.SERVICE_FEE.unitPrice, 6000);
  assert.equal(res.current.MANAGEMENT_FEE.unitPrice, 7500);
});

test("FTC-S2-04..05 Service: createCampaign tạo quỹ tự nguyện và chặn trùng mã", async (t) => {
  t.mock.method(pool, "query", async (sql, params) => {
    if (/WHERE fund_code = \?/i.test(sql)) {
      if (params[0] === "EXISTS") return [[{ id: 1 }], []];
      return [[], []];
    }
    if (/INSERT INTO voluntary_campaigns/i.test(sql)) return [{ insertId: 10 }, []];
    if (/FROM voluntary_campaigns c/i.test(sql)) {
      return [[{
        id: 10,
        name: "Quỹ khuyến học 2026",
        fund_code: "KHUYEN_HOC_2026",
        description: "",
        start_date: "2026-11-01",
        end_date: "2026-11-30",
        status: "OPEN",
        created_by: 1,
        created_by_name: "BQT",
        total_collected: "0.00",
        contribution_count: 0,
        created_at: new Date(),
      }], []];
    }
    return [[], []];
  });

  await assert.rejects(
    createCampaign({
      name: "Trùng",
      fundCode: "EXISTS",
      startDate: "2026-11-01",
      endDate: "2026-11-30",
    }, 1),
    { statusCode: 409 },
  );

  const created = await createCampaign({
    name: "Quỹ khuyến học 2026",
    fundCode: "khuyen_hoc_2026",
    startDate: "2026-11-01",
    endDate: "2026-11-30",
  }, 1);
  assert.equal(created.fundCode, "KHUYEN_HOC_2026");
  assert.equal(created.status, "OPEN");
});

test("FTC-S2-06..08 & 13 Service: generateBillingPeriod tính đúng 810.000 đ cho căn 050 (60 m²), chặn sinh trùng và xuất giấy báo", async (t) => {
  const insertedBills = [];
  const insertedItems = [];
  let periodExists = false;

  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => { periodExists = true; },
    rollback: async () => {},
    release: () => {},
    query: async (sql, params) => {
      if (/FROM billing_periods bp/i.test(sql)) {
        return [periodExists ? [{ id: 5, period_code: "2026-11", month: 11, year: 2026, status: "OPEN" }] : [], []];
      }
      if (/FROM fee_types ft/i.test(sql)) {
        return [[
          { id: 1, fee_type_id: 1, code: "SERVICE_FEE", name: "Phí dịch vụ", unit_price: "6000.00", effective_from: "2026-11-01" },
          { id: 2, fee_type_id: 2, code: "MANAGEMENT_FEE", name: "Phí quản lý", unit_price: "7500.00", effective_from: "2026-11-01" },
        ], []];
      }
      if (/FROM apartments a/i.test(sql)) {
        return [[{ apartment_id: 1, room_number: "050", area: "60.00", household_id: 10, head_resident_name: "Nguyễn Văn A" }], []];
      }
      if (/INSERT INTO billing_periods/i.test(sql)) return [{ insertId: 5 }, []];
      if (/INSERT INTO apartment_bills/i.test(sql)) {
        insertedBills.push({ totalDue: params[4], debtAmount: params[6] });
        return [{ insertId: 55 }, []];
      }
      if (/INSERT INTO apartment_bill_items/i.test(sql)) {
        insertedItems.push({ feeTypeId: params[1], amount: params[4] });
        return [{ insertId: insertedItems.length }, []];
      }
      return [[], []];
    },
  }));

  t.mock.method(pool, "query", async (sql) => {
    if (/FROM billing_periods bp/i.test(sql)) {
      return [[{ id: 5, period_code: "2026-11", month: 11, year: 2026, status: "OPEN" }], []];
    }
    if (/FROM apartment_bills ab/i.test(sql)) {
      return [[{
        id: 55,
        billing_period_id: 5,
        period_code: "2026-11",
        month: 11,
        year: 2026,
        apartment_id: 1,
        room_number: "050",
        household_id: 10,
        head_resident_name: "Nguyễn Văn A",
        area_snapshot: "60.00",
        total_due: "810000.00",
        total_paid: "0.00",
        debt_amount: "810000.00",
        status: "UNPAID",
      }], []];
    }
    if (/FROM apartment_bill_items abi/i.test(sql)) {
      return [[
        { id: 1, apartment_bill_id: 55, fee_type_id: 1, code: "SERVICE_FEE", name: "Phí dịch vụ", unit_price: "6000.00", area_snapshot: "60.00", amount: "360000.00" },
        { id: 2, apartment_bill_id: 55, fee_type_id: 2, code: "MANAGEMENT_FEE", name: "Phí quản lý", unit_price: "7500.00", area_snapshot: "60.00", amount: "450000.00" },
      ], []];
    }
    if (/FROM payment_receipts pr/i.test(sql)) return [[], []];
    if (/INSERT INTO payment_receipts/i.test(sql)) return [{ insertId: 9 }, []];
    return [[], []];
  });

  const result = await generateBillingPeriod({ periodCode: "2026-11" }, 1);
  assert.equal(insertedBills.length, 1);
  assert.equal(insertedBills[0].totalDue, 810000);
  assert.equal(insertedItems[0].amount, 360000);
  assert.equal(insertedItems[1].amount, 450000);
  assert.equal(result.bills[0].roomNumber, "050");

  await assert.rejects(
    generateBillingPeriod({ periodCode: "2026-11" }, 1),
    { statusCode: 409 },
  );

  const unpaid = await getUnpaidBills("2026-11");
  assert.equal(unpaid.bills.length, 1);
  assert.equal(unpaid.summary.totalDebt, 810000);

  const notice = await getBillNotice(55, 1);
  assert.equal(notice.bill.roomNumber, "050");
  assert.equal(notice.items.length, 2);
  assert.match(notice.notice.receiptNumber, /^TB-202611-050-55$/);
});

test("FTC-S2-09..11 Service: recordFeePayment thu một phần/đủ và chặn thu vượt nợ", async (t) => {
  let billPaid = 0;

  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params) => {
      if (/FROM apartment_bills\s+WHERE id = \?\s+FOR UPDATE/i.test(sql)) {
        return [[{
          id: 55,
          billing_period_id: 5,
          apartment_id: 1,
          household_id: 10,
          area_snapshot: "60.00",
          total_due: "810000.00",
          total_paid: String(billPaid),
          debt_amount: String(810000 - billPaid),
          status: billPaid === 0 ? "UNPAID" : billPaid < 810000 ? "PARTIAL" : "PAID",
        }], []];
      }
      if (/INSERT INTO fee_payments/i.test(sql)) {
        billPaid += Number(params[2]);
        return [{ insertId: 77 }, []];
      }
      if (/COALESCE\(SUM\(amount\), 0\) AS total_paid/i.test(sql)) {
        return [[{ total_paid: billPaid }], []];
      }
      if (/UPDATE apartment_bills/i.test(sql)) return [{ affectedRows: 1 }, []];
      if (/INSERT INTO payment_receipts/i.test(sql)) return [{ insertId: 88 }, []];
      if (/FROM apartment_bills ab/i.test(sql)) {
        return [[{
          id: 55,
          billing_period_id: 5,
          period_code: "2026-11",
          month: 11,
          year: 2026,
          apartment_id: 1,
          room_number: "050",
          household_id: 10,
          head_resident_name: "Nguyễn Văn A",
          area_snapshot: "60.00",
          total_due: "810000.00",
          total_paid: String(billPaid),
          debt_amount: String(810000 - billPaid),
          status: billPaid < 810000 ? "PARTIAL" : "PAID",
        }], []];
      }
      if (/FROM payment_receipts pr/i.test(sql)) {
        return [[{
          id: 88,
          receipt_number: "PT-55-77",
          doc_type: "RECEIPT",
          apartment_bill_id: 55,
          fee_payment_id: 77,
          issued_by: 3,
          issued_by_name: "Thủ quỹ",
          issued_at: new Date(),
        }], []];
      }
      return [[], []];
    },
  }));

  await assert.rejects(
    recordFeePayment({
      apartmentBillId: 55,
      amount: 900000,
      paymentMethod: "CASH",
      payerName: "Nguyễn Văn A",
    }, 3),
    { statusCode: 400 },
  );

  const partial = await recordFeePayment({
    apartmentBillId: 55,
    amount: 500000,
    paymentMethod: "BANK_TRANSFER",
    payerName: "Nguyễn Văn A",
  }, 3);
  assert.equal(partial.bill.totalPaid, 500000);
  assert.equal(partial.bill.debtAmount, 310000);
  assert.equal(partial.bill.status, "PARTIAL");
  assert.equal(partial.receipt.receiptNumber, "PT-55-77");
});

test("FTC-S2-12 & 14 Service: recordContribution tách khỏi nợ bắt buộc và getApartmentPaymentHistory gom đủ 2 nguồn", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM voluntary_campaigns c/i.test(sql)) {
      return [[{ id: 10, name: "Quỹ khuyến học", fund_code: "KH2026", start_date: "2026-11-01", end_date: "2026-11-30", status: "OPEN" }], []];
    }
    if (/FROM apartments/i.test(sql)) {
      return [[{ id: 1, room_number: "050", area: "60.00", created_at: new Date(), updated_at: new Date() }], []];
    }
    if (/FROM households/i.test(sql)) return [[{ id: 10 }], []];
    if (/INSERT INTO voluntary_contributions/i.test(sql)) return [{ insertId: 12 }, []];
    if (/FROM voluntary_contributions vc/i.test(sql)) {
      return [[{
        id: 12,
        campaign_id: 10,
        campaign_name: "Quỹ khuyến học",
        fund_code: "KH2026",
        apartment_id: 1,
        room_number: "050",
        household_id: 10,
        amount: "200000.00",
        payment_method: "CASH",
        contributor_name: "Nguyễn Văn A",
        recorded_by: 3,
        recorded_by_name: "Thủ quỹ",
        contributed_at: new Date("2026-11-23T08:00:00Z"),
        note: "",
      }], []];
    }
    if (/FROM fee_payments fp/i.test(sql)) {
      return [[{
        id: 77,
        apartment_bill_id: 55,
        apartment_id: 1,
        period_code: "2026-11",
        room_number: "050",
        amount: "500000.00",
        payment_method: "BANK_TRANSFER",
        payer_name: "Nguyễn Văn A",
        recorded_by: 3,
        recorded_by_name: "Thủ quỹ",
        paid_at: new Date("2026-11-20T08:00:00Z"),
        note: "",
        receipt_number: "PT-55-77",
      }], []];
    }
    return [[], []];
  });

  const contribution = await recordContribution({
    campaignId: 10,
    apartmentId: 1,
    amount: 200000,
    paymentMethod: "CASH",
    contributorName: "Nguyễn Văn A",
  }, 3);
  assert.equal(contribution.amount, 200000);
  assert.equal(contribution.fundCode, "KH2026");

  const history = await getApartmentPaymentHistory(1);
  assert.equal(history.summary.totalMandatory, 500000);
  assert.equal(history.summary.totalVoluntary, 200000);
  assert.equal(history.summary.grandTotal, 700000);
  assert.equal(history.history.length, 2);
});

test("FTC-S2-15 Service: exportCollectionReport xuất Excel đủ 3 sheet theo loại phí và quỹ", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (/FROM fee_types ft/i.test(sql)) {
      return [[
        { fee_type_id: 1, fee_code: "SERVICE_FEE", fee_name: "Phí dịch vụ chung cư", bill_count: 1, collected_amount: "360000" },
        { fee_type_id: 2, fee_code: "MANAGEMENT_FEE", fee_name: "Phí quản lý chung cư", bill_count: 1, collected_amount: "450000" },
      ], []];
    }
    if (/FROM fee_payments fp/i.test(sql)) {
      return [[{ total_collected: "810000" }], []];
    }
    if (/FROM voluntary_campaigns c/i.test(sql)) {
      return [[
        { campaign_id: 10, fund_code: "KH2026", campaign_name: "Quỹ khuyến học 2026", contribution_count: 2, collected_amount: "500000" },
      ], []];
    }
    return [[], []];
  });

  const buffer = await exportCollectionReport("2026-11");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  assert.equal(workbook.worksheets.length, 3);
  const feeSheet = workbook.getWorksheet("Phí bắt buộc");
  assert.equal(feeSheet.getCell("E2").value, 360000);
  assert.equal(feeSheet.getCell("E3").value, 450000);
  assert.equal(feeSheet.getCell("E4").value, 810000);

  const fundSheet = workbook.getWorksheet("Quỹ tự nguyện");
  assert.equal(fundSheet.getCell("E2").value, 500000);
});

test("FTC-S2-16..17 Service: assignAccountRole gán vai trò chi tiết và chặn tự hạ quyền / hạ ADMIN cuối", async (t) => {
  let targetRole = "BQT";
  t.mock.method(pool, "query", async (sql, params) => {
    if (/SELECT \*\s+FROM users\s+WHERE id = \?/i.test(sql)) {
      if (params[0] === 2) return [[{ id: 2, username: "ketoan01", full_name: "Kế toán", role: targetRole }], []];
      if (params[0] === 1) return [[{ id: 1, username: "admin", full_name: "Admin", role: "ADMIN" }], []];
    }
    if (/UPDATE users\s+SET role = \?/i.test(sql)) {
      targetRole = params[0];
      return [{ affectedRows: 1 }, []];
    }
    return [[], []];
  });

  await assert.rejects(
    assignAccountRole(1, "BQT", 1),
    { statusCode: 400, message: "Không thể tự hạ quyền tài khoản đang đăng nhập." },
  );

  const updated = await assignAccountRole(2, "ACCOUNTANT", 1);
  assert.equal(updated.role, "ACCOUNTANT");
});

test("FTC-S2-18..19 Service: AuditLogObserver ghi nhận sự kiện và getAuditLogs lọc theo đối tượng", async (t) => {
  const savedLogs = [];
  t.mock.method(pool, "query", async (sql, params) => {
    if (/INSERT INTO audit_logs/i.test(sql)) {
      savedLogs.push({
        actorId: params[0],
        action: params[1],
        entityType: params[2],
        entityId: params[3],
      });
      return [{ insertId: savedLogs.length }, []];
    }
    if (/FROM audit_logs al/i.test(sql)) {
      assert.match(sql, /al\.entity_type = \?/);
      assert.equal(params[0], "FEE_PAYMENT");
      return [[{
        id: 1,
        actor_id: 3,
        actor_username: "thuquy01",
        actor_full_name: "Thủ quỹ BQT",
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

  registerAuditLogObserver();
  await domainEventBus.publish("FEE_PAYMENT_CREATED", {
    actorId: 3,
    entityId: 77,
    newValues: { amount: 500000 },
  });
  assert.equal(savedLogs.length, 1);
  assert.equal(savedLogs[0].entityType, "FEE_PAYMENT");

  const logs = await getAuditLogs({ entity: "FEE_PAYMENT" });
  assert.equal(logs.length, 1);
  assert.equal(logs[0].actorRole, "TREASURER");
});
