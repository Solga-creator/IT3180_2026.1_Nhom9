import { AppError } from "../helpers/AppError.js";
import {
  allow,
  id,
  money,
  method,
  text,
  key,
  fingerprint,
  receiptNumber,
  transaction,
  rowToCamel,
  pageOf,
  period,
  monthRangeVn,
} from "../helpers/financial.js";
import {
  one,
  mapped,
  billById,
  recomputeBill,
  recordAuditInTransaction,
} from "../repositories/billingRepository.js";
import {
  checkDocumentAccess,
  residentHousehold,
} from "./residentBillingService.js";

export async function getPaymentReceipt(paymentId, actor) {
  const numericId = id(paymentId);
  const residentHhId =
    actor?.role === "RESIDENT" ? await residentHousehold(actor) : null;
  const payment = rowToCamel(
    await one("SELECT * FROM fee_payments WHERE id=?", [numericId]),
  );
  if (!payment) throw new AppError(404, "Không tìm thấy biên lai.");
  const bill = await billById(payment.apartmentBillId);
  if (residentHhId !== null) {
    if (!bill || residentHhId !== Number(bill.householdId))
      throw new AppError(404, "Không tìm thấy chứng từ.");
  } else {
    await checkDocumentAccess(actor, bill.householdId);
  }
  return {
    receipt: {
      payment,
      bill,
      voided: payment.status === "VOIDED",
      generatedAt: new Date().toISOString(),
    },
  };
}
export async function recordFeePayment(input, actor) {
  allow(actor, ["ADMIN", "TREASURER"]);
  const billId = id(input?.billId),
    amount = money(input?.amount),
    paymentMethod = method(input?.paymentMethod),
    payerName = text(input?.payerName, "Người nộp", 120, true),
    note = text(input?.note, "Ghi chú"),
    requestKey = key(input?.idempotencyKey).toLowerCase();
  if (payerName.length < 2)
    throw new AppError(400, "Tên người nộp từ 2 đến 120 ký tự.");
  const hash = fingerprint({ billId, amount, paymentMethod, payerName, note });
  const replay = async (row, c) => {
    if (row.request_fingerprint !== hash)
      throw new AppError(409, "Mã yêu cầu đã được dùng với nội dung khác.");
    const bill = await billById(Number(row.apartment_bill_id), c);
    await checkDocumentAccess(actor, bill.householdId, c);
    return { payment: rowToCamel(row), bill, replayed: true };
  };
  try {
    return await transaction(async (c) => {
      const bill = await billById(billId, c, true);
      if (!bill) throw new AppError(404, "Không tìm thấy hóa đơn.");
      const existing = await one(
        "SELECT * FROM fee_payments WHERE idempotency_key=? FOR UPDATE",
        [requestKey],
        c,
      );
      if (existing) return replay(existing, c);
      if (bill.lifecycleStatus !== "ISSUED")
        throw new AppError(409, "Không được thu hóa đơn đã hủy.");
      if (bill.debtAmount <= 0) throw new AppError(409, "Hóa đơn đã đủ tiền.");
      if (amount > bill.debtAmount)
        throw new AppError(400, "Số tiền vượt quá khoản còn nợ.");
      const servicePaidAmount = Math.min(
          amount,
          bill.serviceFee - bill.servicePaid,
        ),
        managementPaidAmount = amount - servicePaidAmount;
      const [result] = await c.query(
        `INSERT INTO fee_payments(apartment_bill_id,apartment_id,idempotency_key,request_fingerprint,receipt_number,room_number_snapshot,payer_name_snapshot,amount,service_paid_amount,management_paid_amount,payment_method,note,recorded_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          bill.id,
          bill.apartmentId,
          requestKey,
          hash,
          receiptNumber("BL"),
          bill.roomNumberSnapshot,
          payerName,
          amount,
          servicePaidAmount,
          managementPaidAmount,
          paymentMethod,
          note,
          actor.id,
        ],
      );
      const next = await recomputeBill(bill.id, c),
        payment = rowToCamel(
          await one(
            "SELECT * FROM fee_payments WHERE id=?",
            [result.insertId],
            c,
          ),
        );
      await recordAuditInTransaction(c, {
        actorId: actor.id,
        action: "PAYMENT",
        entityType: "FEE_PAYMENT",
        entityId: payment.id,
        beforeData: bill,
        afterData: { payment, bill: next },
        summary: "Ghi nhận thu phí bắt buộc",
      });
      return { payment, bill: next, replayed: false };
    });
  } catch (err) {
    if (
      err.code === "ER_DUP_ENTRY" &&
      err.message.includes("uq_s2_payment_key")
    ) {
      const old = await one(
        "SELECT * FROM fee_payments WHERE idempotency_key=?",
        [requestKey],
      );
      if (old) return replay(old);
    }
    throw err;
  }
}
export async function voidPayment(paymentId, input, actor) {
  allow(actor, ["ADMIN", "TREASURER"]);
  const n = id(paymentId),
    reason = text(input?.reason, "Lý do", 255, true),
    original = await one(
      "SELECT apartment_bill_id FROM fee_payments WHERE id=?",
      [n],
    );
  if (!original) throw new AppError(404, "Không tìm thấy khoản thu.");
  return transaction(async (c) => {
    const before = await billById(Number(original.apartment_bill_id), c, true),
      payment = await one(
        "SELECT * FROM fee_payments WHERE id=? FOR UPDATE",
        [n],
        c,
      );
    if (!payment || Number(payment.apartment_bill_id) !== before.id)
      throw new AppError(409, "Khoản thu đã thay đổi.");
    if (payment.status === "VOIDED")
      throw new AppError(409, "Khoản thu đã hủy, không trừ tiền lần nữa.");
    await c.query(
      `UPDATE fee_payments SET status='VOIDED',void_reason=?,voided_by=?,voided_at=CURRENT_TIMESTAMP WHERE id=?`,
      [reason, actor.id, n],
    );
    const bill = await recomputeBill(before.id, c),
      next = rowToCamel(
        await one("SELECT * FROM fee_payments WHERE id=?", [n], c),
      );
    await recordAuditInTransaction(c, {
      actorId: actor.id,
      action: "VOID_PAYMENT",
      entityType: "FEE_PAYMENT",
      entityId: n,
      beforeData: { payment: rowToCamel(payment), bill: before },
      afterData: { payment: next, bill },
      reason,
      summary: "Hủy khoản thu nhầm (không tự hoàn tiền)",
    });
    return { payment: next, bill };
  });
}
export async function getApartmentPaymentHistory(
  apartmentId,
  actor,
  query = {},
) {
  allow(actor);
  const apt = await one(
    "SELECT id,room_number,area FROM apartments WHERE id=?",
    [id(apartmentId)],
  );
  if (!apt) throw new AppError(404, "Không tìm thấy căn hộ.");
  const paymentWhere = ["p.apartment_id=?"],
    contributionWhere = ["apartment_id=?"],
    billWhere = ["apartment_id=?"],
    paymentParams = [apt.id],
    contributionParams = [apt.id],
    billParams = [apt.id];
  if (query.householdId) {
    const h = id(query.householdId),
      household = await one("SELECT apartment_id FROM households WHERE id=?", [
        h,
      ]);
    if (!household || Number(household.apartment_id) !== apt.id)
      throw new AppError(400, "Hộ không thuộc căn hộ đã chọn.");
    paymentWhere.push("b.household_id=?");
    paymentParams.push(h);
    contributionWhere.push("household_id=?");
    contributionParams.push(h);
    billWhere.push("household_id=?");
    billParams.push(h);
  }
  if (query.period) {
    const p = period(query.period);
    paymentWhere.push("b.period_code=?");
    paymentParams.push(p);
    contributionWhere.push("contributed_at>=? AND contributed_at<?");
    contributionParams.push(...monthRangeVn(p));
    billWhere.push("period_code=?");
    billParams.push(p);
  }
  if (query.status) {
    if (!["VALID", "VOIDED"].includes(query.status))
      throw new AppError(400, "Trạng thái không hợp lệ.");
    paymentWhere.push("p.status=?");
    paymentParams.push(query.status);
    contributionWhere.push("status=?");
    contributionParams.push(query.status);
  }
  const payments = await mapped(
      `SELECT p.* FROM fee_payments p JOIN apartment_bills b ON b.id=p.apartment_bill_id WHERE ${paymentWhere.join(" AND ")} ORDER BY p.paid_at DESC,p.id DESC`,
      paymentParams,
    ),
    contributions = await mapped(
      `SELECT * FROM voluntary_contributions WHERE ${contributionWhere.join(" AND ")} ORDER BY contributed_at DESC,id DESC`,
      contributionParams,
    );
  const bills = await mapped(
    `SELECT * FROM apartment_bills WHERE ${billWhere.join(" AND ")} ORDER BY period_code DESC,revision DESC`,
    billParams,
  );
  for (const b of bills) b.period = b.periodCode;
  const items = [
    ...payments.map((p) => ({ ...p, kind: "MANDATORY", timestamp: p.paidAt })),
    ...contributions.map((p) => ({
      ...p,
      kind: "VOLUNTARY",
      timestamp: p.contributedAt,
    })),
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp) || b.id - a.id);
  return {
    ...pageOf(items, query),
    payments: pageOf(payments, query),
    contributions: pageOf(contributions, query),
    apartment: rowToCamel(apt),
    bills,
    totals: {
      mandatoryCollected: payments
        .filter((p) => p.status === "VALID")
        .reduce((a, p) => a + p.amount, 0),
      voluntaryCollected: contributions
        .filter((p) => p.status === "VALID")
        .reduce((a, p) => a + p.amount, 0),
    },
  };
}
