import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createIntent,
  extractFeeRateDiffs,
  readIntent,
  resolveFeeRateDraft,
} from "../src/services/billingRequests.mjs";
import { formatDateVN } from "../src/utils/format.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) =>
  fs.readFileSync(path.join(__dirname, "..", "src", rel), "utf8");

test("Review Hardening: readIntent rejects corrupted JSON without valid payload/idempotencyKey", () => {
  const store = new Map([
    ["empty_obj", "{}"],
    ["null_payload", JSON.stringify({ payload: null })],
    ["missing_key", JSON.stringify({ payload: { billId: 1 } })],
    ["blank_key", JSON.stringify({ payload: { idempotencyKey: "   " } })],
    ["valid", JSON.stringify({ payload: { billId: 1, idempotencyKey: "uuid-1" } })],
  ]);
  const storage = { getItem: (k) => store.get(k) ?? null };

  assert.equal(readIntent(storage, "empty_obj"), null);
  assert.equal(readIntent(storage, "null_payload"), null);
  assert.equal(readIntent(storage, "missing_key"), null);
  assert.equal(readIntent(storage, "blank_key"), null);
  assert.deepEqual(readIntent(storage, "valid"), {
    payload: { billId: 1, idempotencyKey: "uuid-1" },
  });
});

test("Review Hardening: createIntent produces valid UUIDv4 even without crypto.randomUUID", () => {
  const origRandomUUID = crypto.randomUUID;
  try {
    Object.defineProperty(crypto, "randomUUID", {
      value: undefined,
      configurable: true,
    });
    const intent = createIntent({ billId: 10, amount: 50000 });
    assert.match(
      intent.payload.idempotencyKey,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  } finally {
    Object.defineProperty(crypto, "randomUUID", {
      value: origRandomUUID,
      configurable: true,
    });
  }
});

test("Review Hardening: formatDateVN formats ISO dates cleanly", () => {
  assert.equal(formatDateVN("2026-12-08"), "08/12/2026");
  assert.equal(formatDateVN("2026-12-08T10:00:00.000Z"), "08/12/2026");
  assert.equal(formatDateVN(""), "—");
});

test("Review Hardening: BillPanel handles blocked/skipped replace preview and guards setPreferences on submittedOtherBill", () => {
  const src = readSrc("components/billing/BillPanel.jsx");
  assert.match(src, /preview\.blocked\?\.length > 0/);
  assert.match(src, /preview\.eligible\.length === 0/);
  assert.match(src, /if \(!data\.submittedOtherBill\)\s*\{\s*setPreferences\(/);
});

test("Review Hardening: PaymentsAndContributionsPage handles 401/404 on pending banner and BillingAndDebtPage passes room param", () => {
  const paySrc = readSrc("pages/PaymentsAndContributionsPage.jsx");
  assert.match(paySrc, /err\.status === 401/);
  assert.match(paySrc, /err\.status === 404/);
  assert.match(paySrc, /!canCollect \|\| pendingNotFound/);

  const billSrc = readSrc("pages/BillingAndDebtPage.jsx");
  assert.match(billSrc, /apartmentId=\$\{b\.apartmentId\}&room=/);

  const auditSrc = readSrc("pages/AuditLogsPage.jsx");
  assert.match(auditSrc, /log\.entityId != null/);
});

test("Review Hardening: AuthProvider only clears token on 401/403 and App preserves return location state", () => {
  const authSrc = readSrc("contexts/AuthProvider.jsx");
  assert.match(authSrc, /err\?\.status === 401 \|\| err\?\.status === 403/);
  assert.match(authSrc, /onUnauthorized\(/);

  const appSrc = readSrc("App.jsx");
  assert.match(appSrc, /state=\{\{\s*from:/);
  assert.match(appSrc, /resolveReturnTarget/);
});

test("Review Hardening: Modals display errors inside modal and @media print hides dialog backdrop", () => {
  const feeSrc = readSrc("pages/FeeRatesAndCampaignsPage.jsx");
  assert.match(feeSrc, /<Feedback error=\{modalError\} \/>/);

  const resBillingSrc = readSrc("components/billing/ResidentBillingPanel.jsx");
  assert.match(resBillingSrc, /<Feedback error=\{receiptError\} \/>/);

  const resFormSrc = readSrc("pages/ResidentForms.jsx");
  assert.match(resFormSrc, /error && \(/);

  const css = readSrc("styles/global.css");
  assert.match(css, /dialog\.financial-modal::backdrop\s*\{\s*display:\s*none;/);
  assert.match(css, /\.printable-doc \.table-scroll\s*\{\s*overflow:\s*visible;/);
  assert.ok(!css.includes(".financial-modal button + button"));
});

test("Task 2 UI fixes: ResidentBillingPanel handles VOIDED compact card & valid CTA buttons; BillingAndDebtPage counts UNPAID+PARTIAL and opens filter list", () => {
  const resSrc = readSrc("components/billing/ResidentBillingPanel.jsx");
  assert.ok(
    !resSrc.includes("Thanh toán trực tuyến"),
    "ResidentBillingPanel must not advertise non-existent online payment",
  );
  assert.match(
    resSrc,
    /c\.status\s*===\s*["']VOIDED["']/,
    "ResidentBillingPanel compact card must check VOIDED status instead of hardcoding positive badge",
  );
  assert.match(
    resSrc,
    /className="btn secondary"/,
    "ResidentBillingPanel compact footer links must include .btn secondary",
  );

  const billingSrc = readSrc("pages/BillingAndDebtPage.jsx");
  assert.match(
    billingSrc,
    /resolveBillingFocus/,
    "BillingAndDebtPage must use resolveBillingFocus",
  );
  assert.match(
    billingSrc,
    /statusCounts\.UNPAID\s*\+\s*statusCounts\.PARTIAL/,
    "BillingAndDebtPage debt counter must sum UNPAID + PARTIAL",
  );
});

test("Task 3 UI fixes: FeeRates uses currentRate/live sim without fake goal; IssueAccount modal shows errors; HomePage closes add modal & syncs rename", () => {
  const feeSrc = readSrc("pages/FeeRatesAndCampaignsPage.jsx");
  assert.match(feeSrc, /rates\.data\?\.currentRate/, "must read server currentRate");
  assert.ok(!feeSrc.includes("10_000_000"), "must not fabricate 10M fundraising goal");
  assert.ok(!feeSrc.includes("campaignGoal"), "must remove fabricated campaignGoal helper");

  const issueSrc = readSrc("pages/IssueAccountPage.jsx");
  const modalIdx = issueSrc.indexOf('<form className="modal-card"');
  assert.ok(modalIdx !== -1);
  assert.match(
    issueSrc.slice(modalIdx),
    /error\s*&&\s*\(/,
    "IssueAccountPage modal must display {error} inside modal-card",
  );

  const homeSrc = readSrc("pages/HomePage.jsx");
  assert.match(
    homeSrc,
    /setShowAddForm\(false\)/,
    "HomePage onSubmit must close add-apartment modal on success",
  );
  assert.match(
    homeSrc,
    /onSaveEdit[\s\S]*?setResidentsList[\s\S]*?setSelectedFloorKey/,
    "HomePage onSaveEdit must sync residentsList and selectedFloorKey after rename",
  );
});

test("P2 FeeRates single source of truth: dials, inputs, and PUT payload share currentRate-seeded controlled draft", () => {
  const editedServiceOnly = resolveFeeRateDraft({
    currentRate: { serviceUnitPrice: 6000, managementUnitPrice: 9000 },
    draftService: "6500",
    draftMgmt: null,
  });
  assert.equal(editedServiceOnly.serviceInput, "6500");
  assert.equal(editedServiceOnly.mgmtInput, "9000");
  assert.equal(editedServiceOnly.previewService, 6500);
  assert.equal(editedServiceOnly.previewMgmt, 9000);
  assert.equal(editedServiceOnly.isSimulating, true);

  const untouched = resolveFeeRateDraft({
    currentRate: { serviceUnitPrice: 6000, managementUnitPrice: 9000 },
    draftService: null,
    draftMgmt: null,
  });
  assert.equal(untouched.serviceInput, "6000");
  assert.equal(untouched.mgmtInput, "9000");
  assert.equal(untouched.isSimulating, false);

  const feeSrc = readSrc("pages/FeeRatesAndCampaignsPage.jsx");
  assert.ok(
    !feeSrc.includes('defaultValue="6000"') &&
      !feeSrc.includes('defaultValue="7500"'),
    "FeeRatesAndCampaignsPage must not hardcode uncontrolled defaultValue 6000/7500",
  );
  assert.match(feeSrc, /value=\{serviceInput\}/);
  assert.match(feeSrc, /value=\{mgmtInput\}/);
  assert.match(feeSrc, /serviceUnitPrice:\s*Number\(serviceInput\)/);
  assert.match(feeSrc, /managementUnitPrice:\s*Number\(mgmtInput\)/);
});

test("P2 AuditLogsPage feeRateDiff: displays changed managementUnitPrice and/or serviceUnitPrice with labels and omits unchanged +0 rows", () => {
  // 1. Management-only change (6000 -> 6000, 7500 -> 9000) must NOT show service +0
  const mgmtOnly = extractFeeRateDiffs({
    entityType: "FEE_RATE",
    beforeData: { serviceUnitPrice: 6000, managementUnitPrice: 7500 },
    afterData: { serviceUnitPrice: 6000, managementUnitPrice: 9000 },
  });
  assert.deepEqual(mgmtOnly, [
    {
      key: "managementUnitPrice",
      label: "Phí quản lý",
      before: 7500,
      after: 9000,
      delta: 1500,
    },
  ]);

  // 2. Both fees changed -> returns both entries
  const bothChanged = extractFeeRateDiffs({
    entityType: "FEE_RATE",
    beforeData: { serviceUnitPrice: 6000, managementUnitPrice: 7500 },
    afterData: { serviceUnitPrice: 6500, managementUnitPrice: 7000 },
  });
  assert.equal(bothChanged.length, 2);
  assert.equal(bothChanged[0].label, "Phí dịch vụ");
  assert.equal(bothChanged[0].delta, 500);
  assert.equal(bothChanged[1].label, "Phí quản lý");
  assert.equal(bothChanged[1].delta, -500);

  // 3. Unchanged, missing beforeData, or non-FEE_RATE -> returns []
  assert.deepEqual(
    extractFeeRateDiffs({
      entityType: "FEE_RATE",
      beforeData: { serviceUnitPrice: 6000, managementUnitPrice: 7500 },
      afterData: { serviceUnitPrice: 6000, managementUnitPrice: 7500 },
    }),
    [],
  );
  assert.deepEqual(
    extractFeeRateDiffs({
      entityType: "FEE_RATE",
      beforeData: null,
      afterData: { serviceUnitPrice: 6000, managementUnitPrice: 7500 },
    }),
    [],
  );
  assert.deepEqual(
    extractFeeRateDiffs({
      entityType: "APARTMENT_BILL",
      beforeData: { serviceUnitPrice: 6000 },
      afterData: { serviceUnitPrice: 7000 },
    }),
    [],
  );

  // 4. AuditLogsPage wires extractFeeRateDiffs and renders item.label
  const auditSrc = readSrc("pages/AuditLogsPage.jsx");
  assert.match(auditSrc, /extractFeeRateDiffs/);
  assert.match(auditSrc, /item\.label/);
});
