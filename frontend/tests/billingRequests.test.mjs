import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildQuery,
  clearIntent,
  createIntent,
  defaultIntentStorage,
  integerAmount,
  paymentAllocation,
  pendingKey,
  readIntent,
  resolveBillingFocus,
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
    /buildQuery\(\{\s*page,\s*search,\s*status,\s*unpaidOnly:/,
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
  assert.equal(formatFundName("QUY_KHUYENHOC"), "Quỹ Khuyến học");
  assert.equal(formatFundName("VI_NGUOI_NGHEO"), "Quỹ Vì người nghèo");
  assert.equal(formatFundName("QUY_NGHEO"), "Quỹ Vì người nghèo");
  assert.equal(formatFundName("BIEN_DAO"), "Quỹ Vì biển đảo");
  assert.equal(formatFundName("TU_THIEN"), "Quỹ Từ thiện");
  assert.equal(formatFundName("QUY_TU_THIEN"), "Quỹ Từ thiện");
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

test("Task 2 Billing focus: unissued room selection never falls back to another apartment's bill and respects active filters", () => {
  const bill050 = { id: 10, roomNumberSnapshot: "050", status: "UNPAID" };
  const bill101 = { id: 11, roomNumberSnapshot: "101", status: "PAID" };
  const heatCells = [
    { id: 10, roomNumber: "050", status: "UNPAID", bill: bill050 },
    { id: 11, roomNumber: "101", status: "PAID", bill: bill101 },
    { id: "apt:202", roomNumber: "202", status: "UNISSUED", bill: null },
  ];

  const unissued = resolveBillingFocus({
    focusId: "apt:202",
    heatBills: [bill050, bill101],
    pageItems: [bill050, bill101],
    heatCells,
    hasFilter: false,
  });
  assert.equal(unissued.focusCell?.roomNumber, "202");
  assert.equal(unissued.focusBill, null);

  const filtered = resolveBillingFocus({
    focusId: null,
    heatBills: [bill050, bill101],
    pageItems: [bill101],
    heatCells,
    hasFilter: true,
  });
  assert.equal(filtered.focusBill?.id, 11);
  assert.equal(filtered.focusCell?.roomNumber, "101");

  const emptyFilter = resolveBillingFocus({
    focusId: null,
    heatBills: [bill050, bill101],
    pageItems: [],
    heatCells,
    hasFilter: true,
  });
  assert.equal(emptyFilter.focusBill, null);

  // Final Review Fix #2: after generating bills, stale focusId "apt:202" must not strand right panel blank
  const bill202 = { id: 12, roomNumberSnapshot: "202", status: "UNPAID" };
  const afterGenerate = resolveBillingFocus({
    focusId: "apt:202",
    heatBills: [bill050, bill101, bill202],
    pageItems: [bill050, bill101, bill202],
    heatCells: [
      { id: 10, roomNumber: "050", status: "UNPAID", bill: bill050 },
      { id: 11, roomNumber: "101", status: "PAID", bill: bill101 },
      { id: 12, roomNumber: "202", status: "UNPAID", bill: bill202 },
    ],
    hasFilter: false,
  });
  assert.ok(afterGenerate.focusBill !== null, "stale apt: focusId must not strand right panel blank after bills are generated");

  const billingSrc = fs.readFileSync(
    path.join(srcRoot, "pages/BillingAndDebtPage.jsx"),
    "utf8",
  );
  assert.match(
    billingSrc,
    /if\s*\(prevPeriod\s*!==\s*p\)[\s\S]*?setFocusId\(null\)/,
    "BillingAndDebtPage must reset focusId when period changes",
  );
  assert.match(
    billingSrc,
    /setPreview\(null\);[\s\S]*?setFocusId\(null\)/,
    "BillingAndDebtPage must reset focusId after generating bills",
  );
});

test("P1 Idempotency storage guard: saveIntent verifies persistence and payment/contribution forms abort when storage fails", () => {
  const key = pendingKey(9, "payment");
  const intent = createIntent(
    { billId: 10, amount: 150000, paymentMethod: "CASH" },
    () => "uuid-persist-check",
  );

  // 1. Storage throws on setItem -> returns false
  const throwingStorage = {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {},
  };
  assert.equal(saveIntent(throwingStorage, key, intent), false);

  // 2. Storage silently drops writes -> read-back returns null -> returns false
  const noopStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };
  assert.equal(saveIntent(noopStorage, key, intent), false);

  // 3. Working storage -> returns true
  const okMap = new Map();
  const workingStorage = {
    getItem: (k) => (okMap.has(k) ? okMap.get(k) : null),
    setItem: (k, v) => okMap.set(k, String(v)),
    removeItem: (k) => okMap.delete(k),
  };
  assert.equal(saveIntent(workingStorage, key, intent), true);

  // 4. defaultIntentStorage fallback: local fails, session works -> returns true
  const sessionMap = new Map();
  const fallbackStorage = defaultIntentStorage({
    local: throwingStorage,
    session: {
      getItem: (k) => (sessionMap.has(k) ? sessionMap.get(k) : null),
      setItem: (k, v) => sessionMap.set(k, String(v)),
      removeItem: (k) => sessionMap.delete(k),
    },
  });
  assert.equal(saveIntent(fallbackStorage, key, intent), true);
  assert.equal(readIntent(fallbackStorage, key)?.payload.idempotencyKey, "uuid-persist-check");

  // 5. defaultIntentStorage both fail -> returns false
  const brokenBoth = defaultIntentStorage({
    local: throwingStorage,
    session: throwingStorage,
  });
  assert.equal(saveIntent(brokenBoth, key, intent), false);

  // 6. FinancialUI & ContributionForm abort before api() when saveIntent returns false
  const financialUiSrc = fs.readFileSync(
    path.join(srcRoot, "components/billing/FinancialUI.jsx"),
    "utf8",
  );
  const contribSrc = fs.readFileSync(
    path.join(srcRoot, "components/billing/ContributionForm.jsx"),
    "utf8",
  );
  assert.match(
    financialUiSrc,
    /if\s*\(\s*!saveIntent\(storage,\s*storageKey,\s*next\)\s*\)[\s\S]*?return;[\s\S]*?await\s+api\(["']\/api\/payments["']/,
    "FinancialUI must abort before POST /api/payments when saveIntent fails",
  );
  assert.match(
    contribSrc,
    /if\s*\(\s*!saveIntent\(storage,\s*storageKey,\s*next\)\s*\)[\s\S]*?return;[\s\S]*?await\s+api\(["']\/api\/contributions["']/,
    "ContributionForm must abort before POST /api/contributions when saveIntent fails",
  );
});

test("P2 Filtered billing focus: selecting 101 then filtering to 202 (or empty) never keeps 101 in detail/action panel", () => {
  const bill101 = { id: 101, roomNumberSnapshot: "101", status: "UNPAID" };
  const bill202 = { id: 202, roomNumberSnapshot: "202", status: "UNPAID" };
  const cell101 = { id: 101, roomNumber: "101", status: "UNPAID", bill: bill101 };
  const cell202 = { id: 202, roomNumber: "202", status: "UNPAID", bill: bill202 };
  const cell303 = { id: "apt:303", roomNumber: "303", status: "UNISSUED", bill: null };
  const heatCells = [cell101, cell202, cell303];

  // 1. Selected 101, then filtered to 202 (with filteredCells passed)
  const filteredWithCells = resolveBillingFocus({
    focusId: 101,
    heatBills: [bill101, bill202],
    pageItems: [bill202],
    heatCells,
    filteredCells: [cell202],
    hasFilter: true,
  });
  assert.equal(filteredWithCells.focusBill?.id, 202);
  assert.equal(filteredWithCells.focusCell?.roomNumber, "202");

  // 2. Selected 101, then filtered to 202 (without filteredCells passed)
  const filteredNoCellsArg = resolveBillingFocus({
    focusId: 101,
    heatBills: [bill101, bill202],
    pageItems: [bill202],
    heatCells,
    hasFilter: true,
  });
  assert.equal(filteredNoCellsArg.focusBill?.id, 202);
  assert.equal(filteredNoCellsArg.focusCell?.roomNumber, "202");

  // 3. Selected 101, then filtered to empty result -> must clear both focusBill and focusCell
  const filteredEmpty = resolveBillingFocus({
    focusId: 101,
    heatBills: [bill101, bill202],
    pageItems: [],
    heatCells,
    filteredCells: [],
    hasFilter: true,
  });
  assert.equal(filteredEmpty.focusBill, null);
  assert.equal(filteredEmpty.focusCell, null);

  // 4. Filter matches unissued room 303 and user clicks apt:303 -> focusCell is 303, focusBill is null
  const filteredUnissued = resolveBillingFocus({
    focusId: "apt:303",
    heatBills: [bill101, bill202],
    pageItems: [],
    heatCells,
    filteredCells: [cell303],
    hasFilter: true,
  });
  assert.equal(filteredUnissued.focusBill, null);
  assert.equal(filteredUnissued.focusCell?.roomNumber, "303");

  // 5. BillingAndDebtPage resets focusId when search/status changes and passes filteredCells
  const billingSrc = fs.readFileSync(
    path.join(srcRoot, "pages/BillingAndDebtPage.jsx"),
    "utf8",
  );
  assert.match(
    billingSrc,
    /function\s+filters\(values\)[\s\S]*?setFocusId\(null\)/,
    "BillingAndDebtPage filters() must reset focusId when search/status/period changes",
  );
  assert.match(
    billingSrc,
    /resolveBillingFocus\(\{[\s\S]*?filteredCells/,
    "BillingAndDebtPage must pass filteredCells to resolveBillingFocus",
  );
});

test("P1 Multi-page filtered heatmap focus: clicking a matching page-2+ room selects that room's bill while stale out-of-filter focus still drops", () => {
  const bill101 = { id: 101, roomNumberSnapshot: "101", status: "UNPAID" };
  const bill9121 = { id: 9121, roomNumberSnapshot: "9121", status: "UNPAID" };
  const billPaid = { id: 205, roomNumberSnapshot: "205", status: "PAID" };
  const cell101 = { id: 101, roomNumber: "101", status: "UNPAID", bill: bill101 };
  const cell9121 = { id: 9121, roomNumber: "9121", status: "UNPAID", bill: bill9121 };
  const cellPaid = { id: 205, roomNumber: "205", status: "PAID", bill: billPaid };
  const heatCells = [cell101, cell9121, cellPaid];
  const filteredCells = [cell101, cell9121];

  // Clicking room 9121 on heatmap while table is on page 1 ([bill101]) must open bill 9121
  const page2Click = resolveBillingFocus({
    focusId: 9121,
    heatBills: [bill101, bill9121, billPaid],
    pageItems: [bill101],
    heatCells,
    filteredCells,
    hasFilter: true,
  });
  assert.equal(page2Click.focusBill?.id, 9121);
  assert.equal(page2Click.focusCell?.roomNumber, "9121");

  // Stale focusId for a room excluded by filter (205 PAID) must still fall back to pageItems[0] (101)
  const staleOutOfFilter = resolveBillingFocus({
    focusId: 205,
    heatBills: [bill101, bill9121, billPaid],
    pageItems: [bill101],
    heatCells,
    filteredCells,
    hasFilter: true,
  });
  assert.equal(staleOutOfFilter.focusBill?.id, 101);
  assert.equal(staleOutOfFilter.focusCell?.roomNumber, "101");

  // Changing URL search (including debounced search clear) in BillingAndDebtPage must also clear focusId
  const billingSrc = fs.readFileSync(
    path.join(srcRoot, "pages/BillingAndDebtPage.jsx"),
    "utf8",
  );
  assert.match(
    billingSrc,
    /if\s*\(prevSearch\s*!==\s*search\)[\s\S]*?setFocusId\(null\)/,
    "BillingAndDebtPage must reset focusId whenever URL search changes",
  );
});

test("P2 Overview debt card & unpaidOnly filter: links to /billing?unpaidOnly=true and BillingAndDebtPage filters UNPAID+PARTIAL without conflicting with status", () => {
  const overviewSrc = fs.readFileSync(
    path.join(srcRoot, "pages/OverviewPage.jsx"),
    "utf8",
  );
  assert.ok(
    !overviewSrc.includes('to="/billing?status=UNPAID"'),
    "OverviewPage debt card must not drop PARTIAL bills via status=UNPAID",
  );
  assert.match(
    overviewSrc,
    /to="\/billing\?unpaidOnly=true"/,
    "OverviewPage debt card must navigate to /billing?unpaidOnly=true",
  );

  const billingSrc = fs.readFileSync(
    path.join(srcRoot, "pages/BillingAndDebtPage.jsx"),
    "utf8",
  );
  assert.match(
    billingSrc,
    /const\s+unpaidOnly\s*=\s*params\.get\(["']unpaidOnly["']\)\s*===\s*["']true["']\s*&&\s*!status/,
    "BillingAndDebtPage must parse unpaidOnly and keep it mutually exclusive with status",
  );
  assert.match(
    billingSrc,
    /buildQuery\(\{[\s\S]*?unpaidOnly:\s*unpaidOnly\s*\?\s*["']true["']\s*:\s*["']["']/,
    "BillingAndDebtPage must pass unpaidOnly=true to GET /api/billing-periods/:p/bills",
  );
  assert.match(
    billingSrc,
    /hasFilter\s*=\s*Boolean\(search\s*\|\|\s*status\s*\|\|\s*unpaidOnly\)/,
    "BillingAndDebtPage must treat unpaidOnly as an active filter",
  );
  assert.match(
    billingSrc,
    /unpaidOnly[\s\S]*?cell\.status\s*===\s*["']UNPAID["']\s*\|\|\s*cell\.status\s*===\s*["']PARTIAL["']/,
    "BillingAndDebtPage heatmap filter must highlight both UNPAID and PARTIAL when unpaidOnly is active",
  );
  assert.match(
    billingSrc,
    /filters\(\{\s*status:\s*["']["'],\s*unpaidOnly:\s*["']true["']\s*\}\)/,
    "BillingAndDebtPage must provide a Còn nợ filter chip that clears status and sets unpaidOnly",
  );
  assert.match(
    billingSrc,
    /filters\(\{\s*status:\s*pill\.code,\s*unpaidOnly:\s*["']["']\s*\}\)/,
    "Selecting any status chip must clear unpaidOnly so status=PAID never collides with unpaidOnly=true",
  );
});
