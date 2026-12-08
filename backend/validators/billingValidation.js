import { AppError } from "../helpers/AppError.js";

export function parseBillingPeriodInput(input) {
  let month;
  let year;

  if (typeof input === "string" || input?.periodCode !== undefined) {
    const raw = typeof input === "string" ? input : String(input?.periodCode || "");
    const trimmed = raw.trim();
    const match = /^(\d{4})-(\d{2})$/.exec(trimmed);
    if (!match) {
      throw new AppError(400, "Kỳ thu phải có định dạng YYYY-MM.");
    }
    year = Number(match[1]);
    month = Number(match[2]);
  } else {
    year = Number(input?.year);
    month = Number(input?.month);
  }

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new AppError(400, "Năm kỳ thu phải từ 2000 đến 2100.");
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new AppError(400, "Tháng kỳ thu phải từ 1 đến 12.");
  }

  return {
    year,
    month,
    periodCode: `${year}-${String(month).padStart(2, "0")}`,
  };
}
