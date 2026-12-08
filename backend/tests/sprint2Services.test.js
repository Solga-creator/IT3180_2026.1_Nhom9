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
import { recordFeePayment } from "../services/paymentService.js";
import { recordContribution } from "../services/contributionService.js";
import { generateBillingPeriod } from "../services/billingService.js";
import { updateFeeRates } from "../services/feeRateService.js";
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
