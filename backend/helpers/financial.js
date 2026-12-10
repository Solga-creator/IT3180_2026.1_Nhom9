import crypto from "node:crypto";
import { AppError } from "./AppError.js";
import { pool } from "../config/database.js";
import { getBusinessDate } from "../../shared/businessDate.mjs";

export const today = () => getBusinessDate();
export const currentPeriod = () => today().slice(0, 7);
export const STAFF = ["ADMIN", "BQT", "ACCOUNTANT", "TREASURER"];
export function allow(actor, roles = STAFF) {
  if (!actor || !roles.includes(actor.role))
    throw new AppError(403, "Bạn không có quyền thực hiện thao tác này.");
  if (Boolean(actor.mustChangePassword || actor.must_change_password))
    throw new AppError(
      403,
      "Vui lòng đổi mật khẩu tạm thời trước khi dùng chức năng tài chính.",
    );
}
export function id(value) {
  if (
    !["number", "string"].includes(typeof value) ||
    !/^\d+$/.test(String(value))
  )
    throw new AppError(400, "ID phải là số nguyên dương.");
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0)
    throw new AppError(400, "ID phải là số nguyên dương.");
  return n;
}
export function text(value, label, max = 255, required = false) {
  if (value != null && typeof value !== "string")
    throw new AppError(400, `${label} không hợp lệ.`);
  const result = String(value ?? "").trim();
  if ((required && !result) || result.length > max)
    throw new AppError(400, `${label} bắt buộc, tối đa ${max} ký tự.`);
  return result;
}
export function money(value) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value <= 0 ||
    value > 99999999999999
  )
    throw new AppError(
      400,
      "Số tiền phải là số nguyên đồng dương trong giới hạn cho phép.",
    );
  return value;
}
export function date(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number(value.slice(0, 4)) < 1000 ||
    Number.isNaN(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new AppError(400, "Ngày phải có thật và có định dạng YYYY-MM-DD.");
  return value;
}

export function escapeLike(value) {
  return String(value || "").replace(/[\\%_]/g, "\\$&");
}

export function sanitizeExcelCell(value) {
  const str = String(value ?? "");
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}
export function period(value) {
  if (
    typeof value !== "string" ||
    !/^(20\d\d|2100)-(0[1-9]|1[0-2])$/.test(value)
  )
    throw new AppError(400, "Kỳ thu phải có định dạng YYYY-MM.");
  return value;
}
export function monthRangeVn(p) {
  const valid = period(p);
  const [y, m] = valid.split("-").map(Number);
  return [
    new Date(`${valid}-01T00:00:00+07:00`),
    new Date(Date.UTC(y, m, 1) - 7 * 3600000),
  ];
}
export function key(value) {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    throw new AppError(400, "Mã yêu cầu phải là UUID v4 hợp lệ.");
  return value;
}
export function method(value) {
  if (!["CASH", "BANK_TRANSFER"].includes(value))
    throw new AppError(400, "Chọn Tiền mặt hoặc Chuyển khoản.");
  return value;
}
export const fingerprint = (value) =>
  crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const receiptNumber = (prefix) =>
  `${prefix}-${currentPeriod().replace("-", "")}-${crypto.randomBytes(12).toString("hex")}`;
export function areaFee(area, price) {
  const parts = String(area).split(".");
  if (!/^\d+(\.\d{1,2})?$/.test(String(area)))
    throw new AppError(422, "Diện tích không hợp lệ.");
  const scaled =
    BigInt(parts[0]) * 100n + BigInt((parts[1] || "").padEnd(2, "0"));
  const amount = Number((scaled * BigInt(price) + 50n) / 100n);
  if (!Number.isSafeInteger(amount) || amount > 99999999999999 || scaled <= 0)
    throw new AppError(422, "Số tiền tính phí vượt giới hạn cho phép.");
  return amount;
}
export async function transaction(run, { retry = 2 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const c = await pool.getConnection();
    try {
      await c.beginTransaction();
      const value = await run(c);
      await c.commit();
      return value;
    } catch (err) {
      await c.rollback().catch(() => {});
      if (
        attempt < retry &&
        ["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"].includes(err.code)
      )
        continue;
      if (err.code === "ER_ROW_IS_REFERENCED_2")
        throw new AppError(
          409,
          "Dữ liệu đang được chứng từ tham chiếu; không thể xóa.",
        );
      throw err;
    } finally {
      c.release();
    }
  }
}
export function pagination(query = {}) {
  const page = Number(query.page ?? 1),
    pageSize = Number(query.pageSize ?? 20);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  )
    throw new AppError(400, "Phân trang không hợp lệ (pageSize từ 1 đến 100).");
  return { page, pageSize };
}
export function pageOf(items, query = {}) {
  const { page, pageSize } = pagination(query);
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    pagination: {
      page,
      pageSize,
      totalItems: items.length,
      totalPages: Math.ceil(items.length / pageSize),
    },
  };
}
export function rowToCamel(row) {
  if (!row) return null;
  const numeric =
    /^(id|.*_id|amount|.*_amount|.*_price|.*_fee|.*_paid|total_due|debt_amount|area|area_snapshot|revision|token_version|n)$/;
  const result = Object.fromEntries(
    Object.entries(row)
      .filter(
        ([k]) =>
          ![
            "request_fingerprint",
            "idempotency_key",
            "active_apartment_id",
          ].includes(k),
      )
      .map(([k, v]) => [
        k.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase()),
        v instanceof Date
          ? v.toISOString()
          : numeric.test(k) && v !== null
            ? Number(v)
            : v,
      ]),
  );
  if (result.apartmentBillId !== undefined)
    result.billId = result.apartmentBillId;
  return result;
}
