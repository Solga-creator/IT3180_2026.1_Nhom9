import { feeCalculationContext } from "../strategies/feeCalculationStrategy.js";

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateStrategyRate(strategy, rawValue, requiredMessage) {
  if (
    rawValue === undefined ||
    rawValue === null ||
    String(rawValue).trim() === ""
  ) {
    return requiredMessage;
  }
  const num = Number(rawValue);
  try {
    strategy.validateRate(num);
    return null;
  } catch (err) {
    return err.message;
  }
}

export function validateFeeRatesInput(input) {
  const serviceError = validateStrategyRate(
    feeCalculationContext.SERVICE_FEE,
    input?.serviceFee,
    "Đơn giá phí dịch vụ là bắt buộc.",
  );
  if (serviceError) return serviceError;

  const managementError = validateStrategyRate(
    feeCalculationContext.MANAGEMENT_FEE,
    input?.managementFee,
    "Đơn giá phí quản lý là bắt buộc.",
  );
  if (managementError) return managementError;

  const effectiveFrom = String(
    input?.effectiveFrom || new Date().toISOString().slice(0, 10),
  ).trim();
  if (!isValidIsoDate(effectiveFrom)) {
    return "Ngày áp dụng đơn giá không hợp lệ.";
  }

  return null;
}
