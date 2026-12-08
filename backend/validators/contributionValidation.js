import { PAYMENT_METHODS } from "./paymentValidation.js";

export function validateContributionInput(input) {
  const campaignId = Number(input?.campaignId);
  const apartmentId = Number(input?.apartmentId);
  const amountRaw = input?.amount;
  const paymentMethod = String(input?.paymentMethod || "CASH").trim();
  const contributorName = String(input?.contributorName || "").trim();
  const note = String(input?.note || "").trim();

  if (!Number.isInteger(campaignId) || campaignId <= 0) {
    return "Chọn đợt đóng góp hợp lệ.";
  }
  if (!Number.isInteger(apartmentId) || apartmentId <= 0) {
    return "Chọn căn hộ hợp lệ.";
  }
  if (
    amountRaw === undefined ||
    amountRaw === null ||
    String(amountRaw).trim() === ""
  ) {
    return "Số tiền ủng hộ là bắt buộc.";
  }
  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0) {
    return "Số tiền ủng hộ phải lớn hơn 0.";
  }
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return "Hình thức đóng góp phải là Tiền mặt hoặc Chuyển khoản.";
  }
  if (contributorName.length < 2 || contributorName.length > 120) {
    return "Tên người ủng hộ phải từ 2 đến 120 ký tự.";
  }
  if (note.length > 255) {
    return "Ghi chú không được vượt quá 255 ký tự.";
  }
  return null;
}
