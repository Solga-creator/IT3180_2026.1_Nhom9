export const PAYMENT_METHODS = ["CASH", "BANK_TRANSFER"];

export function validatePaymentInput(input) {
  const billId = Number(input?.apartmentBillId ?? input?.billId);
  const amountRaw = input?.amount;
  const paymentMethod = String(input?.paymentMethod || "").trim();
  const payerName = String(input?.payerName || "").trim();
  const note = String(input?.note || "").trim();

  if (!Number.isInteger(billId) || billId <= 0) {
    return "Chọn hóa đơn căn hộ hợp lệ.";
  }
  if (
    amountRaw === undefined ||
    amountRaw === null ||
    String(amountRaw).trim() === ""
  ) {
    return "Số tiền nộp là bắt buộc.";
  }
  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0) {
    return "Số tiền nộp phải lớn hơn 0.";
  }
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return "Hình thức thanh toán phải là Tiền mặt hoặc Chuyển khoản.";
  }
  if (payerName.length < 2 || payerName.length > 120) {
    return "Tên người nộp phải từ 2 đến 120 ký tự.";
  }
  if (note.length > 255) {
    return "Ghi chú không được vượt quá 255 ký tự.";
  }
  return null;
}
