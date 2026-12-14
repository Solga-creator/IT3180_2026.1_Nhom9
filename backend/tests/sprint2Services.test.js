import test from "node:test";
import assert from "node:assert/strict";
import {
  allow,
  money,
  areaFee,
  period,
  monthRangeVn,
  date,
  key,
  pagination,
  pageOf,
} from "../helpers/financial.js";
import { pool } from "../config/database.js";
import { recordFeePayment } from "../services/paymentService.js";
import {
  recordContribution,
  voidContribution,
} from "../services/contributionService.js";
import {
  generateBillingPeriod,
  getNotices,
  previewBills,
} from "../services/billingService.js";
import { getFeeRates, updateFeeRates } from "../services/feeRateService.js";
import { getBillingSummary } from "../services/billingQueryService.js";
import { getCampaigns } from "../services/campaignService.js";
import { getCollectionSummary } from "../services/reportService.js";
test("S2 money boundary: exact whole VND, safe schema range, exact area rounding", () => {
  for (const value of [0, -1, 0.1, "1000", null, Infinity, 1e14])
    assert.throws(() => money(value), { statusCode: 400 });
  assert.equal(areaFee("60.00", 6000), 360000);
  assert.equal(areaFee("0.01", 2500), 25);
  assert.equal(areaFee("1.25", 7001), 8751);
});
test("S2 dates, period and UUID request-key validation", () => {
  for (const value of ["2026-13", "2026-1", null, "bad"])
    assert.throws(() => period(value));
  assert.throws(() => date("2026-02-30"));
  assert.equal(date("2028-02-29"), "2028-02-29");
  assert.throws(() => key("reused-opaque-key"));
  assert.equal(
    key("3b114515-8528-4b1a-9000-000000000001"),
    "3b114515-8528-4b1a-9000-000000000001",
  );
});
test("S2 pagination rejects invalid sizes and does not change totals scope", () => {
  for (const query of [{ page: 0 }, { pageSize: 101 }, { pageSize: 1.5 }])
    assert.throws(() => pagination(query), { statusCode: 400 });
  assert.deepEqual(pageOf([1, 2, 3], { page: 2, pageSize: 2 }), {
    items: [3],
    pagination: { page: 2, pageSize: 2, totalItems: 3, totalPages: 2 },
  });
});
test("S2 services enforce permission before DB or replay", async () => {
  const accountant = { id: 2, role: "ACCOUNTANT" },
    treasurer = { id: 3, role: "TREASURER" },
    resident = { id: 5, role: "RESIDENT" };
  await assert.rejects(recordFeePayment({}, accountant), { statusCode: 403 });
  await assert.rejects(recordContribution({}, accountant), { statusCode: 403 });
  await assert.rejects(updateFeeRates({}, treasurer), { statusCode: 403 });
  await assert.rejects(generateBillingPeriod({}, treasurer), {
    statusCode: 403,
  });
  await assert.rejects(getCollectionSummary({}, resident), { statusCode: 403 });
});
test("S2 allow blocks temporary password in both camelCase and snake_case", () => {
  assert.throws(
    () => allow({ id: 1, role: "ADMIN", must_change_password: 1 }, ["ADMIN"]),
    { statusCode: 403 },
  );
  assert.throws(
    () => allow({ id: 1, role: "ADMIN", mustChangePassword: true }, ["ADMIN"]),
    { statusCode: 403 },
  );
});
test("S2 monthRangeVn computes exact Vietnam UTC+7 month boundaries", () => {
  const [start, end] = monthRangeVn("2026-11");
  assert.equal(start.toISOString(), "2026-10-31T17:00:00.000Z");
  assert.equal(end.toISOString(), "2026-11-30T17:00:00.000Z");
});

test("S2 previewBills emits activeResidentCount without FOR UPDATE locks and recordContribution rejects vacant moved-out apartments", async (t) => {
  const seenSql = [];
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql) => {
      seenSql.push(sql);
      if (/FROM fee_rate_configs/i.test(sql)) {
        return [[{ id: 1, service_unit_price: "6000.00", management_unit_price: "7500.00", effective_from: "2026-01-01" }], []];
      }
      if (/FROM apartments/i.test(sql)) return [[{ id: 1, room_number: "101", area: "60.00" }], []];
      if (/FROM households/i.test(sql)) return [[{ id: 10, apartment_id: 1, head_resident_id: 100 }], []];
      if (/FROM residents/i.test(sql)) {
        return [
          [
            { id: 100, household_id: 10, full_name: "Old Head", relationship_to_head: "Chủ hộ", current_status: "Chuyển đi", status_start_date: "2026-11-01", status_end_date: null },
            { id: 101, household_id: 10, full_name: "Active Member", relationship_to_head: "Con", current_status: "Thường trú", status_start_date: null, status_end_date: null },
          ],
          [],
        ];
      }
      if (/FROM residency_events/i.test(sql)) return [[], []];
      return [[], []];
    },
  }));

  const preview = await previewBills(
    { period: "2099-01" },
    { id: 1, role: "ACCOUNTANT" },
  );
  assert.equal(preview.blocked.length, 1);
  assert.equal(preview.blocked[0].activeMemberCount, 1);
  assert.equal(preview.blocked[0].activeResidentCount, 1);
  assert.equal(
    seenSql.some((s) => /FOR UPDATE/i.test(s)),
    false,
    "previewBills must not acquire FOR UPDATE locks",
  );

  // recordContribution rejects apartment whose household only has moved-out residents
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql) => {
      if (/FROM voluntary_campaigns/i.test(sql)) {
        return [[{ id: 1, name: "Quỹ", fund_code: "QUY", status: "OPEN", start_date: "2020-01-01", end_date: "2099-12-31" }], []];
      }
      if (/FROM voluntary_contributions/i.test(sql)) return [[], []];
      if (/FROM apartments/i.test(sql)) return [[{ id: 2, room_number: "202" }], []];
      if (/FROM households/i.test(sql)) return [[{ id: 20 }], []];
      if (/FROM residents/i.test(sql)) {
        return [[{ id: 200, household_id: 20, current_status: "Chuyển đi", status_start_date: "2026-11-01", status_end_date: null }], []];
      }
      if (/FROM residency_events/i.test(sql)) return [[], []];
      return [[], []];
    },
  }));

  await assert.rejects(
    recordContribution(
      {
        campaignId: 1,
        apartmentId: 2,
        amount: 100000,
        paymentMethod: "CASH",
        payerName: "Người nộp",
        idempotencyKey: "3b114515-8528-4b1a-9000-000000000002",
      },
      { id: 3, role: "TREASURER" },
    ),
    { statusCode: 422 },
  );
});

test("S2 getNotices batches in 2 queries, enforces staff auth, preserves input order and checks period; voidContribution returns campaign", async (t) => {
  await assert.rejects(
    getNotices("2026-12", "1,2", { id: 5, role: "RESIDENT" }),
    { statusCode: 403 },
  );

  let queryCount = 0;
  t.mock.method(pool, "query", async (sql) => {
    queryCount += 1;
    if (/WHERE id IN/i.test(sql)) {
      return [
        [
          { id: 1, period_code: "2026-12", household_id: 10, lifecycle_status: "ISSUED", debt_amount: "300000" },
          { id: 2, period_code: "2026-12", household_id: 20, lifecycle_status: "ISSUED", debt_amount: "400000" },
        ],
        [],
      ];
    }
    if (/GROUP BY household_id/i.test(sql)) {
      return [[{ household_id: 10, n: "100000" }], []];
    }
    return [[], []];
  });

  const { notices } = await getNotices("2026-12", "2,1", { id: 1, role: "ACCOUNTANT" });
  assert.equal(queryCount, 2);
  assert.deepEqual(notices.map((n) => n.bill.id), [2, 1]);
  assert.equal(notices[0].priorPeriodsDebt, 0);
  assert.equal(notices[0].totalAccumulatedDebt, 400000);
  assert.equal(notices[1].priorPeriodsDebt, 100000);
  assert.equal(notices[1].totalAccumulatedDebt, 400000);

  await assert.rejects(
    getNotices("2026-11", "1,2", { id: 1, role: "ACCOUNTANT" }),
    { statusCode: 400 },
  );

  // voidContribution returns updated campaign
  t.mock.method(pool, "query", async (sql) => {
    if (/SELECT campaign_id FROM voluntary_contributions/i.test(sql)) {
      return [[{ campaign_id: 7 }], []];
    }
    return [[], []];
  });
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql) => {
      if (/FROM voluntary_campaigns WHERE id=\? FOR UPDATE/i.test(sql)) return [[{ id: 7 }], []];
      if (/FROM voluntary_contributions WHERE id=\? FOR UPDATE/i.test(sql)) {
        return [[{ id: 9, campaign_id: 7, status: "VALID", amount: "100000" }], []];
      }
      if (/UPDATE voluntary_contributions/i.test(sql)) return [{ affectedRows: 1 }, []];
      if (/FROM voluntary_contributions WHERE id=\?/i.test(sql)) {
        return [[{ id: 9, campaign_id: 7, status: "VOIDED", amount: "100000", void_reason: "Nhầm" }], []];
      }
      if (/INSERT INTO audit_logs/i.test(sql)) return [{ insertId: 1 }, []];
      if (/FROM voluntary_campaigns c WHERE c\.id=\?/i.test(sql)) {
        return [[{ id: 7, name: "Quỹ", fund_code: "QUY", status: "OPEN", start_date: "2026-01-01", end_date: "2026-12-31", total_contributed: "0" }], []];
      }
      return [[], []];
    },
  }));

  const voided = await voidContribution(9, { reason: "Nhầm" }, { id: 3, role: "TREASURER" });
  assert.equal(voided.contribution.status, "VOIDED");
  assert.equal(voided.campaign.id, 7);
  assert.equal(voided.campaign.totalContributed, 0);
});


test("S2 getCampaigns for RESIDENT verifies active household, includes myContributed, and strips createdBy", async (t) => {
  const seenParams = [];
  t.mock.method(pool, "query", async (sql, params = []) => {
    if (/FROM users u JOIN residents r/i.test(sql)) {
      return [
        [
          {
            id: 50,
            household_id: 501,
            current_status: "Thường trú",
            status_start_date: null,
            status_end_date: null,
          },
        ],
        [],
      ];
    }
    if (/FROM residency_events/i.test(sql)) return [[], []];
    if (/SELECT COUNT\(\*\) n FROM/i.test(sql)) {
      return [[{ n: 1 }], []];
    }
    if (/FROM voluntary_campaigns c/i.test(sql)) {
      seenParams.push({ sql, params });
      return [
        [
          {
            id: 12,
            name: "Ủng hộ khuyến học 2026",
            fund_code: "KHUYEN_HOC",
            description: "Trao học bổng cuối năm",
            start_date: "2026-12-01",
            end_date: "2026-12-31",
            status: "OPEN",
            created_by: 1,
            total_contributed: "1500000",
            my_contributed: "200000",
          },
          {
            id: 13,
            name: "Đợt đã qua hạn",
            fund_code: "KHUYEN_HOC",
            description: "",
            start_date: "2020-01-01",
            end_date: "2020-01-02",
            status: "OPEN",
            created_by: 1,
            total_contributed: "0",
            my_contributed: "0",
          },
        ],
        [],
      ];
    }
    return [[], []];
  });

  const result = await getCampaigns(
    { status: "OPEN", page: 1 },
    { id: 9, role: "RESIDENT" },
  );
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].totalContributed, 1500000);
  assert.equal(result.items[0].myContributed, 200000);
  assert.equal(result.items[0].status, "OPEN");
  assert.equal(result.items[1].status, "CLOSED");
  assert.equal("createdBy" in result.items[0], false);
  assert.equal(seenParams.length, 1);
  assert.match(seenParams[0].sql, /my_contributed/i);
  assert.match(seenParams[0].sql, /c\.status='OPEN'\s+AND\s+c\.end_date>=\?/i);
  assert.equal(seenParams[0].params[0], 501);
  assert.match(String(seenParams[0].params[1]), /^\d{4}-\d{2}-\d{2}$/);
});

test("Task 3 FeeRates: getFeeRates returns currentRate effective <= today and updateFeeRates logs beforeData", async (t) => {
  t.mock.method(pool, "query", async (sql) => {
    if (/SELECT COUNT\(\*\) n FROM/i.test(sql)) return [[{ n: 2 }], []];
    if (/WHERE effective_from<=\?/i.test(sql)) {
      return [
        [
          {
            id: 1,
            service_unit_price: "6000",
            management_unit_price: "7500",
            effective_from: "2026-11-01",
            note: "Hiện hành",
          },
        ],
        [],
      ];
    }
    if (/FROM fee_rate_configs ORDER BY/i.test(sql)) {
      return [
        [
          {
            id: 2,
            service_unit_price: "7000",
            management_unit_price: "8000",
            effective_from: "2099-01-01",
            note: "Tương lai",
          },
        ],
        [],
      ];
    }
    return [[], []];
  });

  const listed = await getFeeRates({ page: 2 }, { id: 1, role: "ADMIN" });
  assert.equal(listed.currentRate?.id, 1);
  assert.equal(listed.currentRate?.serviceUnitPrice, 6000);

  let auditBefore = null;
  t.mock.method(pool, "getConnection", async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      if (/FROM fee_rate_configs ORDER BY effective_from DESC,id DESC LIMIT 1/i.test(sql)) {
        return [
          [
            {
              id: 1,
              service_unit_price: "6000",
              management_unit_price: "7500",
              effective_from: "2026-11-01",
            },
          ],
          [],
        ];
      }
      if (/INSERT INTO fee_rate_configs/i.test(sql)) return [{ insertId: 2 }, []];
      if (/FROM fee_rate_configs WHERE id=\?/i.test(sql)) {
        return [
          [
            {
              id: 2,
              service_unit_price: "6500",
              management_unit_price: "8000",
              effective_from: "2026-12-01",
            },
          ],
          [],
        ];
      }
      if (/INSERT INTO audit_logs/i.test(sql)) {
        auditBefore = params[4] ? JSON.parse(params[4]) : null;
        return [{ insertId: 10 }, []];
      }
      return [[], []];
    },
  }));

  await updateFeeRates(
    {
      serviceUnitPrice: 6500,
      managementUnitPrice: 8000,
      effectiveFrom: "2026-12-01",
      note: "Điều chỉnh",
    },
    { id: 1, role: "ADMIN" },
  );
  assert.equal(auditBefore?.serviceUnitPrice, 6000);
  assert.equal(auditBefore?.managementUnitPrice, 7500);
});

test("Task 5 Prior Debt: getBillingSummary aggregates priorPeriodsDebt independent of current-period bill status", async (t) => {
  let priorSql = "";
  let priorParams = [];
  t.mock.method(pool, "query", async (sql, params = []) => {
    if (/SELECT COUNT\(\*\) n FROM/i.test(sql)) return [[{ n: 0 }], []];
    if (/SELECT COALESCE\(SUM\(b\.total_due\),0\)/i.test(sql)) {
      return [[{ due: "0", paid: "0", debt: "0" }], []];
    }
    if (/SELECT COALESCE\(SUM\(old\.debt_amount\),0\) n/i.test(sql)) {
      priorSql = sql;
      priorParams = params;
      return [[{ n: "1000000" }], []];
    }
    return [[], []];
  });

  const summary = await getBillingSummary(
    "2026-12",
    { unpaidOnly: "true", search: "202" },
    { id: 1, role: "ACCOUNTANT" },
  );
  assert.equal(summary.totals.priorPeriodsDebt, 1000000);
  assert.equal(summary.totals.totalAccumulatedDebt, 1000000);
  assert.ok(
    !/old\.household_id IN \(SELECT b\.household_id FROM apartment_bills b/i.test(priorSql),
    "priorPeriodsDebt must not exclude prior arrears when current-period bill is PAID or missing",
  );
  assert.match(priorSql, /old\.period_code<\?/i);
  assert.match(priorSql, /old\.room_number_snapshot LIKE \?/i);
  assert.equal(priorParams[0], "2026-12");
});
