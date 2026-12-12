import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createIntent,
  readIntent,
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
