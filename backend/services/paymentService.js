import { pool } from "../config/database.js";
import { AppError } from "../helpers/AppError.js";
import { DOMAIN_EVENTS } from "../observers/auditLogObserver.js";
import { computeBillStatus } from "../observers/billDebtStatusObserver.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import {
  findBillById,
  findBillForUpdate,
  updateBillTotals,
} from "../repositories/apartmentBillRepository.js";
import { findApartmentById } from "../repositories/apartmentRepository.js";
import { listContributionsByApartmentId } from "../repositories/contributionRepository.js";
import {
  createFeePayment,
  listPaymentsByApartmentId,
  sumPaymentsByBillId,
} from "../repositories/feePaymentRepository.js";
import {
  createReceipt,
  findReceiptByPaymentId,
} from "../repositories/receiptRepository.js";
import { validatePaymentInput } from "../validators/paymentValidation.js";

export async function recordFeePayment(input, userId) {
  const error = validatePaymentInput(input);
  if (error) {
    throw new AppError(400, error);
  }

  const billId = Number(input.apartmentBillId ?? input.billId);
  const amount = Math.round(Number(input.amount));
  const paymentMethod = String(input.paymentMethod).trim();
  const payerName = String(input.payerName).trim();
  const note = String(input?.note || "").trim();

  const connection = await pool.getConnection();
  let paymentId;
  let updatedBill;
  let receipt;
  let oldSnapshot;

  try {
    await connection.beginTransaction();

    const bill = await findBillForUpdate(billId, connection);
    if (!bill) {
      throw new AppError(404, "Không tìm thấy hóa đơn căn hộ.");
    }
    if (bill.debtAmount <= 0 || bill.status === "PAID") {
      throw new AppError(400, "Hóa đơn này đã được thanh toán đủ.");
    }
    if (amount > bill.debtAmount) {
      throw new AppError(
        400,
        `Số tiền nộp (${amount.toLocaleString("vi-VN")} đ) vượt quá số còn nợ (${bill.debtAmount.toLocaleString("vi-VN")} đ).`,
      );
    }

    oldSnapshot = {
      totalPaid: bill.totalPaid,
      debtAmount: bill.debtAmount,
      status: bill.status,
    };

    paymentId = await createFeePayment(
      {
        apartmentBillId: bill.id,
        apartmentId: bill.apartmentId,
        amount,
        paymentMethod,
        payerName,
        recordedBy: userId,
        note,
      },
      connection,
    );

    const sumPaid = await sumPaymentsByBillId(bill.id, connection);
    const nextState = computeBillStatus(bill.totalDue, sumPaid);
    await updateBillTotals(bill.id, nextState, connection);

    const receiptNumber = `PT-${bill.id}-${paymentId}`;
    receipt = await createReceipt(
      {
        receiptNumber,
        docType: "RECEIPT",
        apartmentBillId: bill.id,
        feePaymentId: paymentId,
        issuedBy: userId,
      },
      connection,
    );

    updatedBill = await findBillById(bill.id, connection);
    receipt = (await findReceiptByPaymentId(paymentId, connection)) || receipt;

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  await domainEventBus.publish(DOMAIN_EVENTS.FEE_PAYMENT_CREATED, {
    actorId: userId,
    action: "PAYMENT",
    entityType: "FEE_PAYMENT",
    entityId: paymentId,
    billId,
    oldValues: oldSnapshot,
    newValues: {
      apartmentId: updatedBill.apartmentId,
      roomNumber: updatedBill.roomNumber,
      periodCode: updatedBill.periodCode,
      amount,
      paymentMethod,
      payerName,
      receiptNumber: receipt.receiptNumber,
      totalPaid: updatedBill.totalPaid,
      debtAmount: updatedBill.debtAmount,
      status: updatedBill.status,
    },
  });

  return {
    payment: {
      id: paymentId,
      apartmentBillId: billId,
      apartmentId: updatedBill.apartmentId,
      roomNumber: updatedBill.roomNumber,
      periodCode: updatedBill.periodCode,
      amount,
      paymentMethod,
      payerName,
      note,
      receiptNumber: receipt.receiptNumber,
    },
    bill: updatedBill,
    receipt,
  };
}

export async function getApartmentPaymentHistory(apartmentIdInput) {
  const apartmentId = Number(apartmentIdInput);
  if (!Number.isInteger(apartmentId) || apartmentId <= 0) {
    throw new AppError(400, "Mã căn hộ không hợp lệ.");
  }

  const apartment = await findApartmentById(apartmentId);
  if (!apartment) {
    throw new AppError(404, "Không tìm thấy căn hộ.");
  }

  const [mandatoryPayments, voluntaryContributions] = await Promise.all([
    listPaymentsByApartmentId(apartmentId),
    listContributionsByApartmentId(apartmentId),
  ]);

  const history = [
    ...mandatoryPayments.map((item) => ({
      kind: "MANDATORY",
      id: `M-${item.id}`,
      title: `Phí bắt buộc kỳ ${item.periodCode}`,
      amount: item.amount,
      paymentMethod: item.paymentMethod,
      payerName: item.payerName,
      recordedByName: item.recordedByName,
      receiptNumber: item.receiptNumber,
      note: item.note,
      timestamp: item.paidAt,
    })),
    ...voluntaryContributions.map((item) => ({
      kind: "VOLUNTARY",
      id: `V-${item.id}`,
      title: `Ủng hộ: ${item.campaignName} (${item.fundCode})`,
      amount: item.amount,
      paymentMethod: item.paymentMethod,
      payerName: item.contributorName,
      recordedByName: item.recordedByName,
      receiptNumber: null,
      note: item.note,
      timestamp: item.contributedAt,
    })),
  ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const totalMandatory = mandatoryPayments.reduce((s, p) => s + p.amount, 0);
  const totalVoluntary = voluntaryContributions.reduce((s, c) => s + c.amount, 0);

  return {
    apartment,
    summary: {
      totalMandatory,
      totalVoluntary,
      grandTotal: totalMandatory + totalVoluntary,
      transactionCount: history.length,
    },
    mandatoryPayments,
    voluntaryContributions,
    history,
  };
}
