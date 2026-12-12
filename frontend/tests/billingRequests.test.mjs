import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildQuery,
  clearIntent,
  createIntent,
  integerAmount,
  paymentAllocation,
  pendingKey,
  readIntent,
  saveIntent,
  shouldClearPendingIntent,
} from "../src/services/billingRequests.mjs";
import {
  formatFundName,
  getCampaignBadgeMeta,
  getStatusMeta,
} from "../src/utils/format.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(__dirname, "../src");

test("billing query keeps apartment/period/status/page aligned and skips empty filters", () => {
  assert.equal(
    buildQuery({
      period: "2026-12",
      apartmentId: 50,
      status: "PARTIAL",
      page: 2,
      search: "",
    }),
    "period=2026-12&apartmentId=50&status=PARTIAL&page=2",
  );
});

test("pending payment survives reload with same key and exact payload, scoped to actor", () => {
  const storage = new Map(),
    adapter = { getItem: (k) => storage.get(k) };
  const request = createIntent(
    { billId: 5, amount: 500000, paymentMethod: "CASH", payerName: "Test" },
    () => "fixed-request",
  );
  storage.set(pendingKey(1, "payment"), JSON.stringify(request));
  assert.deepEqual(readIntent(adapter, pendingKey(1, "payment")), request);
  assert.equal(readIntent(adapter, pendingKey(2, "payment")), null);
});

test("money input cannot silently round, and service-first allocation matches contract", () => {
  for (const v of ["0", "0.1", "1.5", "-1", "1e3", ""])
    assert.throws(() => integerAmount(v));
  assert.equal(integerAmount("500000"), 500000);
  assert.deepEqual(
    paymentAllocation({ serviceFee: 360000, servicePaid: 0 }, 500000),
    { service: 360000, management: 140000 },
  );
  assert.deepEqual(
    paymentAllocation({ serviceFee: 360000, servicePaid: 360000 }, 310000),
    { service: 0, management: 310000 },
  );
});

test("shouldClearPendingIntent only clears on terminal client validation/not-found errors (400, 404, 422)", () => {
  for (const status of [400, 404, 422]) {
    assert.equal(shouldClearPendingIntent(status), true);
  }
  for (const status of [0, 401, 403, 408, 409, 429, 500, 502, 503, undefined, null]) {
    assert.equal(shouldClearPendingIntent(status), false);
  }
});

test("saveIntent, readIntent, and clearIntent persist and clear pending requests safely", () => {
  const store = new Map();
  const adapter = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const key = pendingKey(7, "contribution");
  const intent = createIntent(
    { campaignId: 3, apartmentId: 12, amount: 200000 },
    () => "intent-uuid-7",
  );

  saveIntent(adapter, key, intent);
  assert.deepEqual(readIntent(adapter, key), intent);

  clearIntent(adapter, key);
  assert.equal(readIntent(adapter, key), null);
});

test("Task 5 S2-BUG-001 & Cross-bill isolation: BillPanel & CollectionForm protect pending intents and avoid cross-bill state corruption", () => {
  const billPanelSrc = fs.readFileSync(
    path.join(srcRoot, "components/billing/BillPanel.jsx"),
    "utf8",
  );
  const financialUiSrc = fs.readFileSync(
    path.join(srcRoot, "components/billing/FinancialUI.jsx"),
    "utf8",
  );
  const paymentsPageSrc = fs.readFileSync(
    path.join(srcRoot, "pages/PaymentsAndContributionsPage.jsx"),
    "utf8",
  );

  // BillPanel renders CollectionForm when hasPendingForBill even if bill cancelled or role changed
  assert.match(
    billPanelSrc,
    /hasPendingForBill/,
    "BillPanel must check hasPendingForBill for S2-BUG-001 recovery",
  );
  assert.match(
    billPanelSrc,
    /\(canCollect\s*&&\s*bill\.lifecycleStatus\s*===\s*["']ISSUED["']\)\s*\|\|\s*hasPendingForBill/,
    "BillPanel must mount CollectionForm when hasPendingForBill is true",
  );
  assert.match(
    billPanelSrc,
    /if\s*\(\s*!data\.submittedOtherBill\s*\)\s*setBill\(data\.bill\)/,
    "BillPanel must not overwrite active bill state when submittedOtherBill is true",
  );
  assert.match(
    billPanelSrc,
    /voided:\s*data\.payment\?\.status\s*===\s*["']VOIDED["']/,
    "BillPanel onPrint receipt must reflect actual payment VOIDED status",
  );

  // CollectionForm isolates inputs to matching bill intent and tags submittedOtherBill
  assert.match(
    financialUiSrc,
    /const\s+matchingIntent\s*=\s*intent\?\.payload\.billId\s*===\s*bill\.id\s*\?\s*intent\s*:\s*null/,
    "CollectionForm must only seed inputs from intent when payload.billId === bill.id",
  );
  assert.match(
    financialUiSrc,
    /const\s+submittedOtherBill\s*=\s*next\.payload\.billId\s*!==\s*bill\.id/,
    "CollectionForm submit must compute submittedOtherBill",
  );
  assert.match(
    financialUiSrc,
    /await\s+onSaved\(\s*\{\s*\.\.\.data,\s*submittedOtherBill\s*\}\s*\)/,
    "CollectionForm submit must pass submittedOtherBill to onSaved",
  );

  assert.match(
    billPanelSrc,
    /onIntentCleared=\{\(\)\s*=>\s*\{[\s\S]*?setIntentVersion[\s\S]*?onChange\(\)/,
    "BillPanel must pass onIntentCleared to CollectionForm so clearing a pending intent unmounts it on cancelled/demoted views",
  );
  assert.match(
    financialUiSrc,
    /onIntentCleared\?\.\(\)/,
    "CollectionForm must invoke onIntentCleared when discarding or clearing a pending intent",
  );

  // PaymentsAndContributionsPage provides 2-step discard for demoted users without canCollect
  assert.match(
    paymentsPageSrc,
    /setIntentVersion/,
    "PaymentsAndContributionsPage must track intentVersion state for discarding pending intents",
  );
  assert.match(
    paymentsPageSrc,
    /clearIntent\s*\(/,
    "PaymentsAndContributionsPage must allow demoted users to clear stuck pending intents after confirmation",
  );
});

test("Task 5 Financial pages: URL search is source of truth, blocked active count handles both fields, and FeeRatesAndCampaignsPage checks save() return value", () => {
  const billingSrc = fs.readFileSync(
    path.join(srcRoot, "pages/BillingAndDebtPage.jsx"),
    "utf8",
  );
  const reportsSrc = fs.readFileSync(
    path.join(srcRoot, "pages/ReportsAndHistoryPage.jsx"),
    "utf8",
  );
  const feeSrc = fs.readFileSync(
    path.join(srcRoot, "pages/FeeRatesAndCampaignsPage.jsx"),
    "utf8",
  );

  // BillingAndDebtPage
  assert.match(
    billingSrc,
    /if\s*\(\s*prevSearch\s*!==\s*search\s*\)/,
    "BillingAndDebtPage must sync searchDraft on URL search changes via prevSearch",
  );
  assert.match(
    billingSrc,
    /buildQuery\(\{\s*page,\s*search,\s*status,?\s*\}\)/,
    "BillingAndDebtPage must use URL search param in useFinancialQuery",
  );
  assert.match(
    billingSrc,
    /b\.activeMemberCount\s*\?\?\s*b\.activeResidentCount/,
    "BillingAndDebtPage must support activeMemberCount ?? activeResidentCount",
  );

  // ReportsAndHistoryPage
  assert.match(
    reportsSrc,
    /if\s*\(\s*prevSearch\s*!==\s*search\s*\)/,
    "ReportsAndHistoryPage must sync searchDraft on URL search changes via prevSearch",
  );
  assert.match(
    reportsSrc,
    /search,\s*status,?\s*\}\)/,
    "ReportsAndHistoryPage must use URL search param in buildQuery",
  );
  assert.match(
    reportsSrc,
    /placeholder="Tìm theo số phòng hoặc người nộp…"/,
    "ReportsAndHistoryPage search placeholder must match backend search scope",
  );

  // FeeRatesAndCampaignsPage
  assert.match(feeSrc, /return\s+true;/, "save() must return true on success");
  assert.match(feeSrc, /return\s+false;/, "save() must return false on error");
  assert.match(
    feeSrc,
    /if\s*\(\s*ok\s*\)\s*form\.reset\(\)/,
    "Campaign creation must reset form on successful save",
  );
  assert.match(
    feeSrc,
    /if\s*\(\s*ok\s*\)\s*setClosing\(null\)/,
    "Closing modal must only close when save() returns true",
  );
});

test("Resident portal campaigns: formatFundName maps fund codes and ResidentBillingPanel displays /api/campaigns", () => {
  assert.equal(formatFundName("KHUYEN_HOC"), "Quỹ Khuyến học");
  assert.equal(formatFundName("VI_NGUOI_NGHEO"), "Quỹ Vì người nghèo");
  assert.equal(formatFundName("BIEN_DAO"), "Quỹ Vì biển đảo");
  assert.equal(formatFundName("TU_THIEN"), "Quỹ Từ thiện");
  assert.equal(formatFundName("NGUOI_CAO_TUOI"), "Quỹ Chăm sóc người cao tuổi");
  assert.equal(formatFundName("CUSTOM_FUND"), "CUSTOM_FUND");

  const residentPanelSrc = fs.readFileSync(
    path.join(srcRoot, "components/billing/ResidentBillingPanel.jsx"),
    "utf8",
  );
  assert.match(
    residentPanelSrc,
    /useFinancialQuery\(\s*`\/api\/campaigns/,
    "ResidentBillingPanel must query /api/campaigns via useFinancialQuery",
  );
  assert.match(
    residentPanelSrc,
    /campaignStatus/,
    "ResidentBillingPanel must support filtering campaigns by status",
  );
  assert.match(
    residentPanelSrc,
    /c\.myContributed/,
    "ResidentBillingPanel must show the household's contribution per campaign",
  );
  assert.match(
    residentPanelSrc,
    /c\.totalContributed/,
    "ResidentBillingPanel must show totalContributed per campaign",
  );
});

test("Cross-role QA fixes: Chuyển đến badge, campaign date-aware badge, resident notice endpoint, AuditLogsPage APARTMENT filter, and ContributionForm empty hint", () => {
  assert.equal(getStatusMeta("Chuyển đến").tone, "info");
  assert.equal(getStatusMeta("CHUYEN_DEN").tone, "info");

  assert.deepEqual(
    getCampaignBadgeMeta(
      { status: "OPEN", startDate: "2026-12-08", endDate: "2026-12-08" },
      "2026-12-09",
    ),
    { status: "CLOSED", label: "Đã đóng", tone: "neutral" },
  );
  assert.deepEqual(
    getCampaignBadgeMeta(
      { status: "OPEN", startDate: "2026-12-15", endDate: "2026-12-20" },
      "2026-12-09",
    ),
    { status: "UPCOMING", label: "Sắp mở", tone: "info" },
  );
  assert.deepEqual(
    getCampaignBadgeMeta(
      { status: "OPEN", startDate: "2026-12-08", endDate: "2026-12-12" },
      "2026-12-09",
    ),
    { status: "OPEN", label: "Đang mở", tone: "positive" },
  );
  assert.deepEqual(
    getCampaignBadgeMeta(
      { status: "CLOSED", startDate: "2026-12-08", endDate: "2026-12-12" },
      "2026-12-09",
    ),
    { status: "CLOSED", label: "Đã đóng", tone: "neutral" },
  );

  const residentPanelSrc = fs.readFileSync(
    path.join(srcRoot, "components/billing/ResidentBillingPanel.jsx"),
    "utf8",
  );
  assert.match(
    residentPanelSrc,
    /\/api\/me\/bills\/\$\{b\.id\}\/notice/,
    "ResidentBillingPanel must fetch /api/me/bills/${b.id}/notice for Giấy báo",
  );
  assert.match(
    residentPanelSrc,
    /getCampaignBadgeMeta/,
    "ResidentBillingPanel must use getCampaignBadgeMeta so expired/upcoming campaigns are clearly labeled",
  );

  const feeSrc = fs.readFileSync(
    path.join(srcRoot, "pages/FeeRatesAndCampaignsPage.jsx"),
    "utf8",
  );
  assert.match(
    feeSrc,
    /getCampaignBadgeMeta/,
    "FeeRatesAndCampaignsPage must use getCampaignBadgeMeta to stay consistent with /payments and Resident portal",
  );

  const auditSrc = fs.readFileSync(
    path.join(srcRoot, "pages/AuditLogsPage.jsx"),
    "utf8",
  );
  assert.match(
    auditSrc,
    /value:\s*["']APARTMENT["']/,
    "AuditLogsPage ENTITY_OPTIONS must include APARTMENT",
  );

  const contribSrc = fs.readFileSync(
    path.join(srcRoot, "components/billing/ContributionForm.jsx"),
    "utf8",
  );
  assert.match(
    contribSrc,
    /Chưa có đợt vận động nào đang mở và trong thời hạn nhận đóng góp hôm\s+nay\./,
    "ContributionForm must explain when no campaigns are active today",
  );
});
