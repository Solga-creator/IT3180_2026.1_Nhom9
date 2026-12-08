function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateCampaignInput(input) {
  const name = String(input?.name || "").trim();
  const fundCode = String(input?.fundCode || "").trim();
  const description = String(input?.description || "").trim();
  const startDate = String(input?.startDate || "").trim();
  const endDate = String(input?.endDate || "").trim();

  if (name.length < 2 || name.length > 150) {
    return "Tên đợt đóng góp phải từ 2 đến 150 ký tự.";
  }
  if (fundCode.length < 2 || fundCode.length > 50 || !/^[A-Za-z0-9_-]+$/.test(fundCode)) {
    return "Mã quỹ từ 2 đến 50 ký tự (chữ, số, gạch dưới hoặc gạch ngang).";
  }
  if (description.length > 1000) {
    return "Mô tả đợt đóng góp không vượt quá 1000 ký tự.";
  }
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    return "Ngày bắt đầu và ngày kết thúc không hợp lệ.";
  }
  if (startDate > endDate) {
    return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
  }
  return null;
}

export function validateCampaignStatus(status) {
  if (status !== "OPEN" && status !== "CLOSED") {
    return "Trạng thái đợt đóng góp phải là OPEN hoặc CLOSED.";
  }
  return null;
}
