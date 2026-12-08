import { debug } from "../helpers/debug.js";
import {
  findBillById,
  updateBillTotals,
} from "../repositories/apartmentBillRepository.js";
import { sumPaymentsByBillId } from "../repositories/feePaymentRepository.js";
import { domainEventBus } from "./domainEventBus.js";

/**
 * Tính trạng thái thanh toán hóa đơn căn hộ từ tổng phải thu và tổng đã nộp.
 */
export function computeBillStatus(totalDue, totalPaid) {
  const due = Math.round(Number(totalDue) * 100) / 100;
  const paid = Math.round(Number(totalPaid) * 100) / 100;
  const debtAmount = Math.max(0, Math.round((due - paid) * 100) / 100);
  let status = "UNPAID";
  if (debtAmount <= 0) {
    status = "PAID";
  } else if (paid > 0) {
    status = "PARTIAL";
  }
  return {
    totalPaid: paid,
    debtAmount,
    status,
  };
}

let registered = false;

export function registerBillDebtStatusObserver() {
  if (registered) return;
  registered = true;

  domainEventBus.subscribe("FEE_PAYMENT_CREATED", async (payload) => {
    try {
      const billId = payload?.billId;
      if (!billId) return;
      const bill = await findBillById(billId);
      if (!bill) return;
      const totalPaid = await sumPaymentsByBillId(billId);
      const next = computeBillStatus(bill.totalDue, totalPaid);
      if (
        bill.totalPaid !== next.totalPaid ||
        bill.debtAmount !== next.debtAmount ||
        bill.status !== next.status
      ) {
        await updateBillTotals(billId, next);
      }
    } catch (error) {
      debug("billDebtStatusObserver error", error.message);
    }
  });
}
