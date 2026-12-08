import test from "node:test";
import assert from "node:assert/strict";
import { AppError } from "../helpers/AppError.js";
import { computeBillStatus } from "../observers/billDebtStatusObserver.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import { feeCalculationContext } from "../strategies/feeCalculationStrategy.js";
import {
  ASSIGNABLE_STAFF_ROLES,
  validateAccountRole,
} from "../validators/accountValidation.js";
import { parseBillingPeriodInput } from "../validators/billingValidation.js";
import {
  validateCampaignInput,
  validateCampaignStatus,
} from "../validators/campaignValidation.js";
import { validateContributionInput } from "../validators/contributionValidation.js";
import { validateFeeRatesInput } from "../validators/feeValidation.js";
import { validatePaymentInput } from "../validators/paymentValidation.js";

test("FTC-S2-01..03: FeeCalculationStrategy & validateFeeRatesInput kiểm tra đúng khung giá dịch vụ (2.500–16.500) và quản lý (>= 7.000)", () => {
  assert.equal(
    validateFeeRatesInput({
      serviceFee: 6000,
      managementFee: 7500,
      effectiveFrom: "2026-11-01",
    }),
    null,
  );
  assert.equal(feeCalculationContext.calculateFee("SERVICE_FEE", 60, 6000), 360000);
  assert.equal(feeCalculationContext.calculateFee("MANAGEMENT_FEE", 60, 7500), 450000);

  assert.match(
    validateFeeRatesInput({ serviceFee: 2000, managementFee: 7500, effectiveFrom: "2026-11-01" }),
    /2\.500 - 16\.500/,
  );
  assert.match(
    validateFeeRatesInput({ serviceFee: 18000, managementFee: 7500, effectiveFrom: "2026-11-01" }),
    /2\.500 - 16\.500/,
  );
  assert.match(
    validateFeeRatesInput({ serviceFee: 6000, managementFee: 6500, effectiveFrom: "2026-11-01" }),
    /7\.000/,
  );
});

test("FTC-S2-04..05: validateCampaignInput & validateCampaignStatus kiểm tra quỹ tự nguyện", () => {
  assert.equal(
    validateCampaignInput({
      name: "Quỹ khuyến học 2026",
      fundCode: "KHUYEN_HOC_2026",
      startDate: "2026-11-01",
      endDate: "2026-11-30",
    }),
    null,
  );
  assert.equal(
    validateCampaignInput({
      name: "Quỹ khuyến học 2026",
      fundCode: "KHUYEN_HOC_2026",
      startDate: "2026-11-30",
      endDate: "2026-11-01",
    }),
    "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.",
  );
  assert.equal(validateCampaignStatus("OPEN"), null);
  assert.equal(validateCampaignStatus("CLOSED"), null);
  assert.match(validateCampaignStatus("PAUSED"), /OPEN hoặc CLOSED/);
});

test("US-008: parseBillingPeriodInput chuẩn hóa kỳ YYYY-MM hoặc {month, year}", () => {
  assert.deepEqual(parseBillingPeriodInput("2026-11"), {
    year: 2026,
    month: 11,
    periodCode: "2026-11",
  });
  assert.deepEqual(parseBillingPeriodInput({ month: 5, year: 2026 }), {
    year: 2026,
    month: 5,
    periodCode: "2026-05",
  });
  assert.throws(() => parseBillingPeriodInput("2026/11"), AppError);
  assert.throws(() => parseBillingPeriodInput({ month: 13, year: 2026 }), AppError);
});

test("FTC-S2-09..11: computeBillStatus & validatePaymentInput xử lý nộp đủ, nộp một phần và chặn số âm", () => {
  assert.deepEqual(computeBillStatus(810000, 810000), {
    totalPaid: 810000,
    debtAmount: 0,
    status: "PAID",
  });
  assert.deepEqual(computeBillStatus(810000, 500000), {
    totalPaid: 500000,
    debtAmount: 310000,
    status: "PARTIAL",
  });
  assert.deepEqual(computeBillStatus(810000, 0), {
    totalPaid: 0,
    debtAmount: 810000,
    status: "UNPAID",
  });

  assert.equal(
    validatePaymentInput({
      apartmentBillId: 1,
      amount: 500000,
      paymentMethod: "BANK_TRANSFER",
      payerName: "Nguyễn Văn A",
    }),
    null,
  );
  assert.equal(
    validatePaymentInput({
      apartmentBillId: 1,
      amount: -100,
      paymentMethod: "CASH",
      payerName: "Nguyễn Văn A",
    }),
    "Số tiền nộp phải lớn hơn 0.",
  );
});

test("US-011: validateContributionInput kiểm tra khoản ủng hộ tự nguyện", () => {
  assert.equal(
    validateContributionInput({
      campaignId: 1,
      apartmentId: 1,
      amount: 200000,
      paymentMethod: "CASH",
      contributorName: "Nguyễn Văn A",
    }),
    null,
  );
  assert.equal(
    validateContributionInput({
      campaignId: 1,
      apartmentId: 1,
      amount: 0,
      paymentMethod: "CASH",
      contributorName: "Nguyễn Văn A",
    }),
    "Số tiền ủng hộ phải lớn hơn 0.",
  );
});

test("FTC-S2-16: validateAccountRole chấp nhận 4 vai trò nhân sự BQT và từ chối vai trò lạ", () => {
  for (const role of ASSIGNABLE_STAFF_ROLES) {
    assert.equal(validateAccountRole(role), null);
  }
  assert.match(validateAccountRole("SUPERADMIN"), /ADMIN, ACCOUNTANT, TREASURER hoặc BQT/);
  assert.match(validateAccountRole("RESIDENT"), /ADMIN, ACCOUNTANT, TREASURER hoặc BQT/);
});

test("Observer Pattern: domainEventBus hỗ trợ subscribe/publish/unsubscribe", async () => {
  const received = [];
  const off = domainEventBus.subscribe("UNIT_TEST_EVENT", (payload) => {
    received.push(payload.value);
  });
  await domainEventBus.publish("UNIT_TEST_EVENT", { value: 1 });
  off();
  await domainEventBus.publish("UNIT_TEST_EVENT", { value: 2 });
  assert.deepEqual(received, [1]);
});
