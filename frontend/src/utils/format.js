import { getBusinessDate } from "../../../shared/businessDate.mjs";
const vndFormatter = new Intl.NumberFormat("vi-VN");

export function formatVnd(amount) {
  const numeric = Number(amount || 0);
  if (!Number.isFinite(numeric)) return "0 đ";
  return `${vndFormatter.format(Math.round(numeric))} đ`;
}

export function formatDateTime(isoString) {
  if (!isoString) return "—";
  try {
    return new Date(isoString).toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(isoString);
  }
}

export function formatRole(role) {
  switch (role) {
    case "ADMIN":
      return "Quản trị";
    case "ACCOUNTANT":
      return "Kế toán BQT";
    case "TREASURER":
      return "Thủ quỹ BQT";
    case "RESIDENT":
      return "Cư dân";
    default:
      return "Thành viên BQT";
  }
}

export function formatPaymentMethod(method) {
  return method === "BANK_TRANSFER" ? "Chuyển khoản" : "Tiền mặt";
}

export function formatBillStatus(status) {
  if (status === "PAID") return "Đã nộp đủ";
  if (status === "PARTIAL") return "Nộp một phần";
  return "Chưa nộp";
}

export function currentPeriodCode() {
  return getBusinessDate().slice(0, 7);
}

export function todayIsoDate() {
  return getBusinessDate();
}
