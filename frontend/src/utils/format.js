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

export function formatDateVN(isoDate) {
  if (!isoDate) return "—";
  const str = String(isoDate).slice(0, 10);
  const parts = str.split("-");
  if (parts.length !== 3) return String(isoDate);
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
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

const FUND_NAMES = {
  KHUYEN_HOC: "Quỹ Khuyến học",
  QUY_KHUYENHOC: "Quỹ Khuyến học",
  VI_NGUOI_NGHEO: "Quỹ Vì người nghèo",
  QUY_NGHEO: "Quỹ Vì người nghèo",
  BIEN_DAO: "Quỹ Vì biển đảo",
  TU_THIEN: "Quỹ Từ thiện",
  QUY_TU_THIEN: "Quỹ Từ thiện",
  NGUOI_CAO_TUOI: "Quỹ Chăm sóc người cao tuổi",
};

export function formatFundName(fundCode) {
  if (!fundCode) return "—";
  const key = String(fundCode).trim().toUpperCase();
  return FUND_NAMES[key] || String(fundCode);
}

export function currentPeriodCode() {
  return getBusinessDate().slice(0, 7);
}

export function todayIsoDate() {
  return getBusinessDate();
}

const STATUS_MAP = {
  // Residency statuses
  "Thường trú": { label: "Thường trú", tone: "positive" },
  THUONG_TRU: { label: "Thường trú", tone: "positive" },
  "Tạm trú": { label: "Tạm trú", tone: "info" },
  TAM_TRU: { label: "Tạm trú", tone: "info" },
  "Tạm vắng": { label: "Tạm vắng", tone: "warning" },
  TAM_VANG: { label: "Tạm vắng", tone: "warning" },
  "Chuyển đến": { label: "Chuyển đến", tone: "info" },
  CHUYEN_DEN: { label: "Chuyển đến", tone: "info" },
  "Chuyển đi": { label: "Chuyển đi", tone: "neutral" },
  CHUYEN_DI: { label: "Chuyển đi", tone: "neutral" },

  // Bill statuses
  PAID: { label: "Đã nộp đủ", tone: "positive" },
  PARTIAL: { label: "Nộp một phần", tone: "warning" },
  UNPAID: { label: "Chưa nộp", tone: "danger" },
  ISSUED: { label: "Đã phát hành", tone: "info" },
  CANCELLED: { label: "Đã hủy", tone: "neutral" },

  // Payment & contribution statuses
  VALID: { label: "Hợp lệ", tone: "positive" },
  VOIDED: { label: "Đã hủy", tone: "danger" },

  // Campaign statuses
  OPEN: { label: "Đang mở", tone: "positive" },
  CLOSED: { label: "Đã đóng", tone: "neutral" },

  // Account statuses
  ACTIVE: { label: "Đang hoạt động", tone: "positive" },
  PENDING: { label: "Chờ kích hoạt", tone: "warning" },
  INACTIVE: { label: "Ngừng hoạt động", tone: "danger" },
  LOCKED: { label: "Đã khóa", tone: "danger" },

  // Roles
  ADMIN: { label: "Quản trị", tone: "info" },
  ACCOUNTANT: { label: "Kế toán BQT", tone: "info" },
  TREASURER: { label: "Thủ quỹ BQT", tone: "positive" },
  BQT: { label: "Thành viên BQT", tone: "neutral" },
  RESIDENT: { label: "Cư dân", tone: "neutral" },

  // Occupancy
  OCCUPIED: { label: "Đang ở", tone: "positive" },
  VACANT: { label: "Trống", tone: "neutral" },
};

export function getStatusMeta(status) {
  if (status === null || status === undefined || status === "") {
    return { label: "—", tone: "neutral" };
  }
  const key = String(status);
  return STATUS_MAP[key] || { label: key, tone: "neutral" };
}

export function getCampaignBadgeMeta(campaign, today = todayIsoDate()) {
  if (
    !campaign ||
    campaign.status === "CLOSED" ||
    (campaign.endDate && today > String(campaign.endDate).slice(0, 10))
  ) {
    return { status: "CLOSED", label: "Đã đóng", tone: "neutral" };
  }
  if (campaign.startDate && today < String(campaign.startDate).slice(0, 10)) {
    return { status: "UPCOMING", label: "Sắp mở", tone: "info" };
  }
  return { status: "OPEN", label: "Đang mở", tone: "positive" };
}
