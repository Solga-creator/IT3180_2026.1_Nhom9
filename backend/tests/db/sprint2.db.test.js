import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mysql from "mysql2/promise";
import ExcelJS from "exceljs";

// Deliberately do not load .env. Only an explicitly selected LOCAL test DB may be reset.
const name = process.env.TEST_DB_NAME,
  host = process.env.TEST_DB_HOST,
  port = Number(process.env.TEST_DB_PORT);
if (
  !name?.endsWith("_s2_test") ||
  !["127.0.0.1", "localhost"].includes(host) ||
  !port ||
  process.env.ALLOW_TEST_DB_RESET !== "yes"
)
  throw new Error(
    "DB tests require explicit local TEST_DB_* and ALLOW_TEST_DB_RESET=yes.",
  );
Object.assign(process.env, {
  DB_HOST: host,
  DB_PORT: String(port),
  DB_NAME: name,
  DB_USER: process.env.TEST_DB_USER || "root",
  DB_PASSWORD: process.env.TEST_DB_PASSWORD || "",
  JWT_SECRET: "isolated-integration-test-secret-2026",
});
const { pool, migrate } = await import("../../config/database.js");
const {
  previewBills,
  generateBillingPeriod,
  replaceBill,
  cancelBill,
  getBillNotice,
  getNotices,
} = await import("../../services/billingService.js");
const { updateFeeRates, getFeeRates } =
  await import("../../services/feeRateService.js");
const {
  recordFeePayment,
  voidPayment,
  getPaymentReceipt,
  getApartmentPaymentHistory,
} = await import("../../services/paymentService.js");
const { createCampaign, changeCampaignStatus } =
  await import("../../services/campaignService.js");
const { recordContribution, voidContribution, getContributionReceipt } =
  await import("../../services/contributionService.js");
const { getCollectionSummary, exportCollectionReport } =
  await import("../../services/reportService.js");
const { getBillingSummary } =
  await import("../../services/billingQueryService.js");
const { getResidentBills } =
  await import("../../services/residentBillingService.js");
const { getCampaigns } = await import("../../services/campaignService.js");
const { getAuditLogs } = await import("../../services/auditLogService.js");
const { migrateSprint2 } = await import("../../config/sprint2Migration.js");
const { saveApartment, editApartment, removeApartment } =
  await import("../../services/apartmentService.js");
const {
  addResident,
  editResident,
  removeResident,
  updateResidencyStatus,
  exportResidents,
} = await import("../../services/residentService.js");
const { assignAccountRole, removeAccount } =
  await import("../../services/accountService.js");
const { today, currentPeriod } = await import("../../helpers/financial.js");
const { signToken } = await import("../../middlewares/auth.js");
const { default: app } = await import("../../app.js");
const admin = { id: 1, role: "ADMIN" },
  accountant = { id: 2, role: "ACCOUNTANT" },
  treasurer = { id: 3, role: "TREASURER" },
  bqt = { id: 4, role: "BQT" },
  resident = { id: 5, role: "RESIDENT" },
  otherResident = { id: 6, role: "RESIDENT" };
const p = currentPeriod(),
  nextPeriod = () => {
    const [y, m] = p.split("-").map(Number);
    return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  };
async function setup() {
  const c = await pool.getConnection();
  try {
    await c.query("SET FOREIGN_KEY_CHECKS=0");
    for (const table of [
      "audit_logs",
      "voluntary_contributions",
      "voluntary_campaigns",
      "fee_payments",
      "apartment_bills",
      "fee_rate_configs",
      "residency_events",
      "users",
      "residents",
      "households",
      "apartments",
    ])
      await c.query(`TRUNCATE TABLE ${table}`);
  } finally {
    await c.query("SET FOREIGN_KEY_CHECKS=1");
    c.release();
  }
  for (const u of [admin, accountant, treasurer, bqt, resident, otherResident])
    await pool.query(
      "INSERT INTO users(id,username,full_name,password_hash,role,resident_id) VALUES(?,?,?,?,?,NULL)",
      [u.id, "test" + u.id, "Test " + u.id, "not-a-real-password-hash", u.role],
    );
  await pool.query(
    `INSERT INTO apartments(id,room_number,area) VALUES(1,'050',60),(2,'101',90),(3,'EMPTY',50)`,
  );
  await pool.query("INSERT INTO households(id,apartment_id) VALUES(1,1),(2,2)");
  await pool.query(
    `INSERT INTO residents(id,household_id,full_name,birth_date,relationship_to_head) VALUES(1,1,'Nguyễn Văn An','1990-01-01','Chủ hộ'),(2,2,'Trần Thị Bình','1990-01-01','Chủ hộ')`,
  );
  await pool.query("UPDATE households SET head_resident_id=id");
  await pool.query("UPDATE users SET resident_id=1 WHERE id=5");
  await pool.query("UPDATE users SET resident_id=2 WHERE id=6");
  await updateFeeRates(
    {
      serviceUnitPrice: 6000,
      managementUnitPrice: 7500,
      effectiveFrom: "2000-01-01",
    },
    accountant,
  );
}
async function generate(target = p) {
  const preview = await previewBills({ period: target }, accountant);
  return generateBillingPeriod(
    { period: target, previewToken: preview.previewToken },
    accountant,
  );
}
const payment = (billId, amount = 100000, key = crypto.randomUUID()) => ({
  billId,
  amount,
  paymentMethod: "CASH",
  payerName: "Nguyễn Văn An",
  idempotencyKey: key,
});
async function campaign() {
  return (
    await createCampaign(
      {
        name: "Khuyến học",
        fundCode: "KHUYEN_HOC",
        startDate: today(),
        endDate: "2099-12-31",
      },
      bqt,
    )
  ).campaign;
}

test("Sprint 2 — real isolated MySQL journey and regressions", async (t) => {
  await migrate();
  await migrate();
  await t.test(
    "migration creates exactly six financial tables and reruns safely",
    async () => {
      const [r] = await pool.query("SHOW TABLES");
      assert.equal(r.length, 11);
    },
  );
  await t.test(
    "price uses start-of-period; empty apartment skipped; 810,000 bill",
    async () => {
      await setup();
      for (const prices of [
        { serviceUnitPrice: 2499, managementUnitPrice: 7500 },
        { serviceUnitPrice: 16501, managementUnitPrice: 7500 },
        { serviceUnitPrice: 6000, managementUnitPrice: 6999 },
      ])
        await assert.rejects(
          updateFeeRates({ ...prices, effectiveFrom: today() }, accountant),
          { statusCode: 400 },
        );
      await pool.query(
        "INSERT INTO residency_events(resident_id,status,start_date,recorded_by) VALUES(1,'Tạm vắng',?,4)",
        [today()],
      );
      await updateFeeRates(
        {
          serviceUnitPrice: 9000,
          managementUnitPrice: 8000,
          effectiveFrom: "2099-01-01",
        },
        accountant,
      );
      const preview = await previewBills({ period: p }, accountant);
      assert.equal(preview.eligible.length, 2);
      assert.equal(preview.skipped.length, 1);
      const result = await generateBillingPeriod(
        { period: p, previewToken: preview.previewToken },
        accountant,
      );
      assert.equal(result.bills[0].totalDue, 810000);
    },
  );
  await t.test(
    "past period, cross-actor preview, wrong purpose and stale source rejected",
    async () => {
      await setup();
      await assert.rejects(previewBills({ period: "2000-01" }, accountant), {
        statusCode: 422,
      });
      const preview = await previewBills({ period: p }, accountant);
      await assert.rejects(
        generateBillingPeriod(
          { period: p, previewToken: preview.previewToken },
          admin,
        ),
        { statusCode: 403 },
      );
      await pool.query("UPDATE apartments SET area=61 WHERE id=1");
      await assert.rejects(
        generateBillingPeriod(
          { period: p, previewToken: preview.previewToken },
          accountant,
        ),
        { statusCode: 409 },
      );
      assert.equal(
        (await pool.query("SELECT * FROM apartment_bills"))[0].length,
        0,
      );
    },
  );
  await t.test("two generators create only one complete period", async () => {
    await setup();
    const preview = await previewBills({ period: p }, accountant);
    const results = await Promise.allSettled(
      [1, 2].map(() =>
        generateBillingPeriod(
          { period: p, previewToken: preview.previewToken },
          accountant,
        ),
      ),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(
      (await pool.query("SELECT * FROM apartment_bills"))[0].length,
      2,
    );
  });
  await t.test(
    "payment 500,000 allocates 360,000 service and 140,000 management; replay same receipt",
    async () => {
      await setup();
      const { bills } = await generate(),
        input = payment(bills[0].id, 500000),
        a = await recordFeePayment(input, treasurer),
        b = await recordFeePayment(input, treasurer);
      assert.equal(a.payment.servicePaidAmount, 360000);
      assert.equal(a.payment.managementPaidAmount, 140000);
      assert.equal(a.bill.debtAmount, 310000);
      assert.equal(b.replayed, true);
      assert.equal(a.payment.id, b.payment.id);
      await assert.rejects(
        recordFeePayment({ ...input, amount: 1 }, treasurer),
        { statusCode: 409 },
      );
      for (const changed of [
        { paymentMethod: "BANK_TRANSFER" },
        { note: "Đổi ghi chú" },
      ])
        await assert.rejects(
          recordFeePayment({ ...input, ...changed }, treasurer),
          { statusCode: 409 },
        );
      const summary = await getCollectionSummary({ period: p }, bqt);
      assert.deepEqual(
        summary.mandatory.items.map((i) => i.collectedAmount),
        [360000, 140000],
      );
    },
  );
  await t.test(
    "same key concurrent requests return one payment; full-payment replay works",
    async () => {
      await setup();
      const { bills } = await generate(),
        input = payment(bills[0].id, 810000);
      const results = await Promise.all([
        recordFeePayment(input, treasurer),
        recordFeePayment(input, treasurer),
      ]);
      assert.equal(new Set(results.map((r) => r.payment.id)).size, 1);
      assert.equal((await recordFeePayment(input, treasurer)).replayed, true);
      assert.equal(
        (await pool.query("SELECT * FROM fee_payments"))[0].length,
        1,
      );
    },
  );
  await t.test(
    "different keys concurrently cannot overcollect; zero/fractional money rejected",
    async () => {
      await setup();
      const { bills } = await generate(),
        b = bills[0];
      const results = await Promise.allSettled(
        [1, 2].map(() => recordFeePayment(payment(b.id, 810000), treasurer)),
      );
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      await assert.rejects(recordFeePayment(payment(b.id, 0.1), treasurer), {
        statusCode: 400,
      });
      assert.equal(
        (
          await pool.query(
            "SELECT total_paid FROM apartment_bills WHERE id=?",
            [b.id],
          )
        )[0][0].total_paid,
        "810000",
      );
    },
  );
  await t.test(
    "audit failure rolls back payment and generation, not only the log",
    async () => {
      await setup();
      const { bills } = await generate();
      await pool.query(
        `CREATE TRIGGER test_fail_audit BEFORE INSERT ON audit_logs FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='injected audit failure'`,
      );
      try {
        await assert.rejects(recordFeePayment(payment(bills[0].id), treasurer));
        await assert.rejects(generate(nextPeriod()));
        assert.equal(
          (await pool.query("SELECT * FROM fee_payments"))[0].length,
          0,
        );
        assert.equal(
          (
            await pool.query(
              "SELECT total_paid FROM apartment_bills WHERE id=?",
              [bills[0].id],
            )
          )[0][0].total_paid,
          "0",
        );
        assert.equal(
          (
            await pool.query(
              "SELECT * FROM apartment_bills WHERE period_code=?",
              [nextPeriod()],
            )
          )[0].length,
          0,
        );
      } finally {
        await pool.query("DROP TRIGGER test_fail_audit");
      }
    },
  );
  await t.test(
    "void recomputes allocation/debt once; replay voided payment never recreates it",
    async () => {
      await setup();
      const { bills } = await generate(),
        input = payment(bills[0].id, 500000),
        a = await recordFeePayment(input, treasurer),
        v = await voidPayment(a.payment.id, { reason: "Nhập nhầm" }, treasurer);
      assert.equal(v.bill.debtAmount, 810000);
      assert.equal(v.payment.status, "VOIDED");
      await assert.rejects(
        voidPayment(a.payment.id, { reason: "Lặp lại" }, treasurer),
        { statusCode: 409 },
      );
      assert.equal(
        (await recordFeePayment(input, treasurer)).payment.status,
        "VOIDED",
      );
      assert.equal(
        (await getPaymentReceipt(a.payment.id, bqt)).receipt.voided,
        true,
      );
    },
  );
  await t.test(
    "snapshot survives room/head changes; resident access is scoped and revoked after leaving",
    async () => {
      await setup();
      const { bills } = await generate(),
        b = bills[0];
      const paid = await recordFeePayment(payment(b.id, 1000), treasurer),
        c = await campaign(),
        donated = await recordContribution(
          {
            campaignId: c.id,
            apartmentId: 1,
            amount: 2000,
            paymentMethod: "CASH",
            payerName: "Người thử",
            idempotencyKey: crypto.randomUUID(),
          },
          bqt,
        );
      await assert.rejects(getPaymentReceipt(paid.payment.id, otherResident), {
        statusCode: 404,
      });
      await assert.rejects(
        getContributionReceipt(donated.contribution.id, otherResident),
        { statusCode: 404 },
      );
      await pool.query(
        `UPDATE apartments SET room_number='051',area=65 WHERE id=1`,
      );
      await pool.query(`UPDATE residents SET full_name='Tên mới' WHERE id=1`);
      const n = (await getBillNotice(b.id, bqt)).notice;
      assert.equal(n.bill.roomNumberSnapshot, "050");
      assert.equal(n.bill.payerNameSnapshot, "Nguyễn Văn An");
      assert.equal(n.bill.areaSnapshot, 60);
      await assert.rejects(getBillNotice(b.id, otherResident), {
        statusCode: 404,
      });
      assert.equal((await getResidentBills(resident)).items.length, 1);
      await pool.query(
        `INSERT INTO residency_events(resident_id,status,start_date,end_date,recorded_by) VALUES(1,'Chuyển đi',?,NULL,1)`,
        [today()],
      );
      await assert.rejects(getResidentBills(resident), { statusCode: 403 });
      await assert.rejects(getPaymentReceipt(paid.payment.id, resident), {
        statusCode: 403,
      });
      await assert.rejects(
        getContributionReceipt(donated.contribution.id, resident),
        { statusCode: 403 },
      );
    },
  );
  await t.test(
    "cancel/replace keeps old revision and blocks replacement while payment VALID",
    async () => {
      await setup();
      const { bills } = await generate(),
        b = bills[0],
        pay = await recordFeePayment(payment(b.id), treasurer);
      await assert.rejects(cancelBill(b.id, { reason: "Sai" }, accountant), {
        statusCode: 409,
      });
      const blocked = await previewBills(
        { period: p, replacesBillId: b.id },
        accountant,
      );
      await assert.rejects(
        replaceBill(
          b.id,
          { reason: "Còn khoản thu", previewToken: blocked.previewToken },
          accountant,
        ),
        { statusCode: 409 },
      );
      await voidPayment(pay.payment.id, { reason: "Sai thu" }, treasurer);
      const preview = await previewBills(
        { period: p, replacesBillId: b.id },
        accountant,
      );
      await assert.rejects(
        generateBillingPeriod(
          { period: p, previewToken: preview.previewToken },
          accountant,
        ),
        { statusCode: 409 },
      );
      const r = await replaceBill(
        b.id,
        { reason: "Sai hóa đơn", previewToken: preview.previewToken },
        accountant,
      );
      assert.equal(r.bill.revision, 2);
      assert.equal(r.bill.replacesBillId, b.id);
      assert.equal((await getBillNotice(b.id, bqt)).notice.cancelled, true);
      assert.equal(
        (await getBillingSummary(p, {}, bqt)).totals.totalDue,
        2025000,
      );
    },
  );
  await t.test(
    "standalone cancel can reissue once; older revision cannot be replaced again",
    async () => {
      await setup();
      const { bills } = await generate(),
        b = bills[0];
      await cancelBill(b.id, { reason: "Sai dữ liệu" }, accountant);
      const preview = await previewBills(
        { period: p, replacesBillId: b.id },
        accountant,
      );
      const r = await replaceBill(
        b.id,
        { reason: "Phát hành lại", previewToken: preview.previewToken },
        accountant,
      );
      assert.equal(r.bill.revision, 2);
      assert.equal(r.bill.lifecycleStatus, "ISSUED");
      await assert.rejects(
        replaceBill(
          b.id,
          { reason: "Lặp lại", previewToken: preview.previewToken },
          accountant,
        ),
        { statusCode: 409 },
      );
      const [active] = await pool.query(
        "SELECT COUNT(*) n FROM apartment_bills WHERE apartment_id=? AND period_code=? AND lifecycle_status='ISSUED'",
        [b.apartmentId, p],
      );
      assert.equal(active[0].n, 1);
    },
  );
  await t.test(
    "campaign date bounds, replay after close, VOID after close and separate debt",
    async () => {
      await setup();
      const { bills } = await generate(),
        c = await campaign(),
        input = {
          campaignId: c.id,
          apartmentId: 1,
          amount: 200000,
          paymentMethod: "CASH",
          payerName: "Nguyễn Văn An",
          idempotencyKey: crypto.randomUUID(),
        };
      await assert.rejects(
        createCampaign(
          {
            name: "Sai ngày",
            fundCode: "TEST",
            startDate: "2026-12-08",
            endDate: "2026-12-01",
          },
          bqt,
        ),
        { statusCode: 400 },
      );
      const a = await recordContribution(input, bqt);
      await changeCampaignStatus(c.id, "CLOSED", accountant);
      assert.equal(
        (await recordContribution(input, bqt)).contribution.id,
        a.contribution.id,
      );
      await assert.rejects(
        recordContribution(
          { ...input, idempotencyKey: crypto.randomUUID() },
          bqt,
        ),
        { statusCode: 409 },
      );
      await assert.rejects(changeCampaignStatus(c.id, "OPEN", bqt), {
        statusCode: 400,
      });
      await voidContribution(a.contribution.id, { reason: "Nhầm" }, bqt);
      await assert.rejects(
        voidContribution(a.contribution.id, { reason: "Hủy lặp" }, bqt),
        { statusCode: 409 },
      );
      assert.equal(
        (await getContributionReceipt(a.contribution.id, resident)).receipt
          .voided,
        true,
      );
      assert.equal(
        (await getBillNotice(bills[0].id, bqt)).notice.bill.debtAmount,
        810000,
      );
      const expired = (
        await createCampaign(
          {
            name: "Hết hạn",
            fundCode: "KH",
            startDate: "2000-01-01",
            endDate: "2000-01-31",
          },
          bqt,
        )
      ).campaign;
      await assert.rejects(
        recordContribution(
          {
            ...input,
            campaignId: expired.id,
            idempotencyKey: crypto.randomUUID(),
          },
          bqt,
        ),
        { statusCode: 409 },
      );
    },
  );
  await t.test(
    "concurrent contribution/close is serialized; key collision cannot duplicate money",
    async () => {
      await setup();
      const c = await campaign(),
        input = {
          campaignId: c.id,
          apartmentId: 1,
          amount: 200000,
          paymentMethod: "CASH",
          payerName: "Nguyễn Văn An",
          idempotencyKey: crypto.randomUUID(),
        };
      const r = await Promise.all([
        recordContribution(input, bqt),
        recordContribution(input, bqt),
      ]);
      assert.equal(r[0].contribution.id, r[1].contribution.id);
      await Promise.allSettled([
        changeCampaignStatus(c.id, "CLOSED", accountant),
        recordContribution(
          { ...input, idempotencyKey: crypto.randomUUID() },
          treasurer,
        ),
      ]);
      await assert.rejects(
        recordContribution(
          { ...input, idempotencyKey: crypto.randomUUID() },
          treasurer,
        ),
        { statusCode: 409 },
      );
    },
  );
  await t.test(
    "prior debt and report modes; one filter applied to paginated totals and Excel",
    async () => {
      await setup();
      await generate();
      const { bills } = await generate(nextPeriod());
      await recordFeePayment(payment(bills[0].id, 500000), treasurer);
      const result = await getBillingSummary(
        nextPeriod(),
        { apartmentId: 1, pageSize: 1 },
        bqt,
      );
      assert.equal(result.totals.priorPeriodsDebt, 810000);
      assert.equal(result.totals.totalAccumulatedDebt, 1120000);
      const paged = await getBillingSummary(
        nextPeriod(),
        { page: 2, pageSize: 1 },
        bqt,
      );
      assert.equal(paged.pagination.totalItems, 2);
      assert.equal(paged.totals.totalDue, 2025000);
      assert.equal(
        (
          await getCollectionSummary(
            { mode: "period", period: nextPeriod() },
            bqt,
          )
        ).totals.mandatoryCollected,
        500000,
      );
      assert.equal(
        (
          await getCollectionSummary(
            { mode: "collection_month", month: p },
            bqt,
          )
        ).totals.mandatoryCollected,
        500000,
      );
      const buffer = await exportCollectionReport(
          { period: nextPeriod(), apartmentId: 1 },
          bqt,
        ),
        workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      assert.equal(
        workbook.getWorksheet("Phí bắt buộc").getCell("E2").value,
        360000,
      );
      assert.equal(
        workbook.getWorksheet("Phí bắt buộc").getCell("E3").value,
        140000,
      );
      assert.equal(
        workbook.getWorksheet("Tổng hợp thu").getCell("B6").value,
        500000,
      );
      const first = await campaign(),
        second = (
          await createCampaign(
            {
              name: "Từ thiện",
              fundCode: "TU_THIEN",
              startDate: today(),
              endDate: "2099-12-31",
            },
            bqt,
          )
        ).campaign;
      for (const [campaignId, amount] of [
        [first.id, 200000],
        [second.id, 300000],
      ])
        await recordContribution(
          {
            campaignId,
            apartmentId: 1,
            amount,
            paymentMethod: "CASH",
            payerName: "Người thử",
            idempotencyKey: crypto.randomUUID(),
          },
          bqt,
        );
      const multi = new ExcelJS.Workbook();
      await multi.xlsx.load(
        await exportCollectionReport(
          { mode: "collection_month", month: p, apartmentId: 1 },
          bqt,
        ),
      );
      assert.equal(
        multi.getWorksheet("Quỹ tự nguyện").getCell("E2").value,
        200000,
      );
      assert.equal(
        multi.getWorksheet("Quỹ tự nguyện").getCell("E3").value,
        300000,
      );
      assert.equal(
        multi.getWorksheet("Tổng hợp thu").getCell("B6").value,
        1000000,
      );
    },
  );
  await t.test(
    "preview expiry, resumable migration, batch notices and API read filters",
    async () => {
      await setup();
      const before = Date.now,
        preview = await previewBills({ period: p }, accountant);
      assert.equal(
        (await getFeeRates({ pageSize: 1 }, accountant)).items[0].effectiveFrom,
        "2000-01-01",
      );
      try {
        Date.now = () => before() + 601000;
        await assert.rejects(
          generateBillingPeriod(
            { period: p, previewToken: preview.previewToken },
            accountant,
          ),
          { statusCode: 409 },
        );
      } finally {
        Date.now = before;
      }
      const { bills } = await generate(),
        next = await generate(nextPeriod());
      await assert.rejects(
        getNotices(p, `${bills[0].id},${next.bills[0].id}`, bqt),
        { statusCode: 400 },
      );
      assert.equal(
        (await getNotices(p, bills.map((b) => b.id).join(","), bqt)).notices
          .length,
        2,
      );
      let creates = 0;
      await assert.rejects(
        migrateSprint2({
          query: async (sql) => {
            if (sql.startsWith("CREATE") && ++creates === 3)
              throw new Error("Simulated DDL interruption");
            return pool.query(sql);
          },
        }),
        /Simulated DDL/,
      );
      await migrateSprint2(pool);
      assert.equal(
        (await getBillingSummary(p, {}, bqt)).pagination.totalItems,
        2,
      );
      const c = await campaign();
      assert.equal(
        (await getCampaigns({ status: "OPEN" }, resident)).items.length,
        1,
      );
      await changeCampaignStatus(c.id, "CLOSED", accountant);
      assert.equal(
        (await getCampaigns({ status: "OPEN" }, resident)).items.length,
        0,
      );
      const own = await getResidentBills(resident, { period: nextPeriod() });
      assert.equal(own.items.length, 1);
      assert.equal(own.items[0].period, nextPeriod());
      const logs = await getAuditLogs(
        {
          entityType: "APARTMENT_BILL",
          from: "2000-01-01T00:00:00Z",
          to: "2099-01-01T00:00:00Z",
        },
        admin,
      );
      assert.ok(logs.items.length >= 2);
      assert.ok(logs.items.every((l) => l.entityType === "APARTMENT_BILL"));
      await assert.rejects(
        getAuditLogs({ from: "2026-12-09", to: "2026-12-01" }, admin),
        { statusCode: 400 },
      );
    },
  );
  await t.test(
    "middle-payment VOID preserves other allocations; history and Vietnam month boundaries agree",
    async () => {
      await setup();
      const { bills } = await generate(),
        b = bills[0];
      await recordFeePayment(payment(b.id, 200000), treasurer);
      const middle = await recordFeePayment(payment(b.id, 300000), treasurer);
      await recordFeePayment(payment(b.id, 310000), treasurer);
      const v = await voidPayment(
        middle.payment.id,
        { reason: "Thu nhầm lần giữa" },
        treasurer,
      );
      assert.equal(v.bill.totalPaid, 510000);
      assert.equal(v.bill.servicePaid, 200000);
      assert.equal(v.bill.managementPaid, 310000);
      const retry = payment(b.id, 100000);
      const a = await recordFeePayment(retry, treasurer);
      await assert.rejects(
        recordFeePayment({ ...retry, billId: bills[1].id }, treasurer),
        { statusCode: 409 },
      );
      const history = await getApartmentPaymentHistory(1, bqt, {
        period: p,
        status: "VOIDED",
        pageSize: 1,
      });
      assert.equal(history.payments.pagination.totalItems, 1);
      assert.equal(history.items[0].id, middle.payment.id);
      await pool.query("UPDATE fee_payments SET paid_at=? WHERE id=?", [
        `${p}-01 00:00:00`,
        a.payment.id,
      ]);
      const [y, m] = p.split("-").map(Number),
        firstUTC = new Date(Date.UTC(y, m - 1, 1) - 7 * 3600000);
      await pool.query("UPDATE fee_payments SET paid_at=? WHERE id=?", [
        new Date(firstUTC.getTime() - 1000),
        a.payment.id,
      ]);
      assert.equal(
        (
          await getCollectionSummary(
            { mode: "collection_month", month: p },
            bqt,
          )
        ).totals.mandatoryCollected,
        510000,
      );
      await pool.query("UPDATE fee_payments SET paid_at=? WHERE id=?", [
        firstUTC,
        a.payment.id,
      ]);
      assert.equal(
        (
          await getCollectionSummary(
            { mode: "collection_month", month: p },
            bqt,
          )
        ).totals.mandatoryCollected,
        610000,
      );
    },
  );
  await t.test(
    "two ADMINs cannot concurrently demote each other; role change invalidates token",
    async () => {
      await setup();
      await pool.query(
        `INSERT INTO users(id,username,full_name,password_hash,role) VALUES(7,'admin7','Admin7','hash','ADMIN')`,
      );
      const results = await Promise.allSettled([
        assignAccountRole(7, "BQT", 1),
        assignAccountRole(1, "BQT", 7),
      ]);
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      const [admins] = await pool.query(
        `SELECT id FROM users WHERE role='ADMIN'`,
      );
      assert.equal(admins.length, 1);
      const [changed] = await pool.query(
        `SELECT token_version FROM users WHERE role='BQT' AND id IN(1,7)`,
      );
      assert.equal(changed[0].token_version, 1);
    },
  );
  await t.test(
    "financial references reject deletion; reset/CRUD S1 routes coexist with S2",
    async () => {
      await setup();
      await generate();
      await assert.rejects(pool.query("DELETE FROM apartments WHERE id=1"), {
        code: "ER_ROW_IS_REFERENCED_2",
      });
      await assert.rejects(removeAccount(2, 1), { statusCode: 409 });
    },
  );
  await t.test(
    "S1 real DB: apartment/resident CRUD, representative change, residency export and financial delete protection",
    async () => {
      await setup();
      const a = await saveApartment({ roomNumber: "S1-REG", area: 40 });
      await editApartment(a.id, { roomNumber: "S1-REG-EDIT", area: 41 });
      const head = await addResident(
        {
          apartmentId: a.id,
          fullName: "Chủ hộ thử",
          birthDate: "1990-01-01",
          relationship: "Chủ hộ",
        },
        bqt.id,
      );
      await assert.rejects(
        addResident(
          {
            apartmentId: a.id,
            fullName: "Chủ hộ trùng",
            birthDate: "1990-01-01",
            relationship: "Chủ hộ",
          },
          bqt.id,
        ),
        { statusCode: 409 },
      );
      const member = await addResident(
        {
          apartmentId: a.id,
          fullName: "Thành viên thử",
          birthDate: "1995-01-01",
          relationship: "Con",
        },
        bqt.id,
      );
      await editResident(
        member.id,
        {
          fullName: "Đại diện mới",
          birthDate: "1995-01-01",
          relationship: "Chủ hộ",
        },
        bqt.id,
      );
      await updateResidencyStatus(
        head.id,
        { status: "Tạm vắng", startDate: today(), endDate: "" },
        bqt.id,
      );
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(
        await exportResidents("Tạm vắng", "", { apartmentId: a.id }),
      );
      assert.equal(workbook.worksheets[0].getCell("C2").value, "Chủ hộ thử");
      await removeResident(head.id, bqt.id);
      await removeResident(member.id, bqt.id);
      await removeApartment(a.id);
      const { bills } = await generate();
      await assert.rejects(removeResident(1, bqt.id), { statusCode: 409 });
      assert.equal(
        (await getBillNotice(bills[0].id, bqt)).notice.bill.totalDue,
        810000,
      );
      const audit = await getAuditLogs({ entityType: "RESIDENT" }, admin);
      assert.ok(audit.pagination.totalItems >= 4);
    },
  );
  await t.test(
    "HTTP role matrix, JSON envelope, resident reads and missing-token guard",
    async () => {
      await setup();
      const { bills } = await generate(),
        server = app.listen(0, "127.0.0.1");
      await new Promise((r) => server.once("listening", r));
      const base = `http://127.0.0.1:${server.address().port}`,
        call = (path, actor, options = {}) =>
          fetch(base + path, {
            ...options,
            headers: {
              "Content-Type": "application/json",
              ...(actor
                ? {
                    Authorization:
                      "Bearer " +
                      signToken({
                        id: actor.id,
                        username: "test" + actor.id,
                        role: actor.role,
                        token_version: 0,
                      }),
                  }
                : {}),
            },
          });
      try {
        assert.equal((await call("/api/me/bills", resident)).status, 200);
        assert.equal(
          (await call("/api/bills/" + bills[0].id + "/notice", resident))
            .status,
          403,
        );
        assert.equal(
          (
            await call("/api/payments", accountant, {
              method: "POST",
              body: JSON.stringify(payment(bills[0].id)),
            })
          ).status,
          403,
        );
        assert.equal(
          (
            await call("/api/apartments", accountant, {
              method: "POST",
              body: '{"roomNumber":"X","area":60}',
            })
          ).status,
          403,
        );
        assert.equal(
          (await call("/api/billing-periods/" + p + "/bills", bqt)).status,
          200,
        );
        assert.equal(
          (await call("/api/reports/collections/export?period=" + p, bqt))
            .status,
          200,
        );
        assert.equal((await call("/api/fees/rates")).status, 401);
        const token = signToken({
          id: 2,
          username: "test2",
          role: "ACCOUNTANT",
          token_version: 0,
        });
        await assignAccountRole(2, "BQT", 1);
        const stale = await fetch(base + "/api/fees/rates", {
          headers: { Authorization: "Bearer " + token },
        });
        assert.equal(stale.status, 401);
      } finally {
        await new Promise((r) => server.close(r));
      }
    },
  );
});
test.after(async () => {
  await pool.end();
});
