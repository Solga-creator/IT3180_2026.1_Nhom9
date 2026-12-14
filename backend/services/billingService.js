import crypto from "node:crypto";
import { AppError } from "../helpers/AppError.js";
import {
  allow,
  id,
  period,
  currentPeriod,
  transaction,
  areaFee,
  fingerprint,
  text,
  today,
  rowToCamel,
} from "../helpers/financial.js";
import {
  rows,
  one,
  billById,
  recordAuditInTransaction,
} from "../repositories/billingRepository.js";
import { findRateForPeriod } from "./feeRateService.js";
import { resolveEffectiveResidencyStatus } from "../repositories/residentRepository.js";
import {
  checkDocumentAccess,
  residentHousehold,
} from "./residentBillingService.js";
import { feeCalculationContext } from "../strategies/feeCalculationStrategy.js";
// Restarting the server invalidates previews, requiring a fresh confirmation.
const previewSecret = crypto.randomBytes(32);
function sign(value) {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  return (
    payload +
    "." +
    crypto
      .createHmac("sha256", previewSecret)
      .update(payload)
      .digest("base64url")
  );
}
function verify(token, actor, p, replaces) {
  try {
    const [payload, sig, ...extra] = String(token || "").split("."),
      expected = crypto
        .createHmac("sha256", previewSecret)
        .update(payload)
        .digest(),
      actual = Buffer.from(sig || "", "base64url");
    if (
      extra.length ||
      actual.length !== expected.length ||
      !crypto.timingSafeEqual(actual, expected)
    )
      throw 0;
    const claims = JSON.parse(Buffer.from(payload, "base64url"));
    if (claims.actorId !== actor.id)
      throw new AppError(403, "Bản xem trước thuộc người thực hiện khác.");
    if (
      claims.period !== p ||
      claims.replacesBillId !== replaces ||
      claims.expiresAt < Date.now()
    )
      throw 0;
    return claims;
  } catch (err) {
    if (err?.statusCode) throw err;
    throw new AppError(
      409,
      "Bản xem trước không hợp lệ hoặc hết hạn; vui lòng xem trước lại.",
    );
  }
}
async function source(p, c, replacesBillId = null, lock = true) {
  if (!replacesBillId && p < currentPeriod())
    throw new AppError(
      422,
      "Chỉ phát hành mới cho kỳ hiện tại hoặc tương lai.",
    );
  const rate = await findRateForPeriod(p, c, lock);
  if (!rate) throw new AppError(422, "Thiếu đơn giá hiệu lực tại đầu kỳ.");
  const lockSql = lock ? " FOR UPDATE" : "";
  // Read target bill non-locking first so locks always follow canonical order:
  // apartments -> households -> residents -> apartment_bills (no deadlock with generate).
  const existing = replacesBillId
    ? await billById(replacesBillId, c, false)
    : null;
  if (replacesBillId && (!existing || existing.period !== p))
    throw new AppError(404, "Không tìm thấy hóa đơn thay thế đúng kỳ.");
  // Lock source records in a stable order; re-read under these locks after preview.
  const apartments = await rows(
      existing
        ? `SELECT * FROM apartments WHERE id=? ORDER BY id${lockSql}`
        : `SELECT * FROM apartments ORDER BY id${lockSql}`,
      existing ? [existing.apartmentId] : [],
      c,
    ),
    households = await rows(
      existing
        ? `SELECT * FROM households WHERE id=? ORDER BY id${lockSql}`
        : `SELECT * FROM households WHERE status='ACTIVE' ORDER BY id${lockSql}`,
      existing ? [existing.householdId] : [],
      c,
    );
  if (existing && (!households.length || households[0].status !== "ACTIVE")) {
    throw new AppError(
      409,
      "Không thể phát hành thay thế hóa đơn của hộ đã đóng/chuyển đi (cô lập công nợ theo hộ).",
    );
  }
  const householdIds = households.map((h) => h.id),
    residents =
      existing && householdIds.length === 0
        ? []
        : await rows(
            existing
              ? `SELECT * FROM residents WHERE household_id IN (${householdIds.map(() => "?").join(",")}) ORDER BY id${lockSql}`
              : `SELECT * FROM residents ORDER BY id${lockSql}`,
            existing ? householdIds : [],
            c,
          );
  const residentIds = residents.map((r) => r.id);
  const events =
    existing && residentIds.length === 0
      ? []
      : await rows(
          existing
            ? `SELECT *,DATE_FORMAT(start_date,'%Y-%m-%d') start_date,DATE_FORMAT(end_date,'%Y-%m-%d') end_date FROM residency_events WHERE resident_id IN (${residentIds.map(() => "?").join(",")}) ORDER BY start_date DESC,id DESC${lockSql}`
            : `SELECT *,DATE_FORMAT(start_date,'%Y-%m-%d') start_date,DATE_FORMAT(end_date,'%Y-%m-%d') end_date FROM residency_events ORDER BY start_date DESC,id DESC${lockSql}`,
          existing ? residentIds : [],
          c,
        );
  const eligible = [],
    skipped = [],
    blocked = [];
  for (const apt of apartments) {
    if (existing && apt.id !== existing.apartmentId) continue;
    const h = households.find((h) => h.apartment_id === apt.id),
      members = residents
        .filter((r) => r.household_id === h?.id)
        .filter(
          (r) =>
            resolveEffectiveResidencyStatus(
              r,
              events.filter((e) => e.resident_id === r.id),
              today(),
            ).currentStatus !== "Chuyển đi",
        );
    const head =
      members.find((r) => r.id === h?.head_resident_id) ||
      members.find((r) => r.relationship_to_head === "Chủ hộ");
    if (!h || !members.length) {
      skipped.push({
        apartmentId: apt.id,
        roomNumber: apt.room_number,
        reason: "Căn hộ trống (không có nhân khẩu đang cư trú)",
      });
      continue;
    }
    if (!head) {
      blocked.push({
        apartmentId: apt.id,
        roomNumber: apt.room_number,
        activeMemberCount: members.length,
        activeResidentCount: members.length,
        reason: "Còn nhân khẩu đang cư trú nhưng thiếu Chủ hộ đang cư trú",
      });
      continue;
    }
    const serviceFee = feeCalculationContext.calculateFee(
        "SERVICE_FEE",
        apt.area,
        rate.serviceUnitPrice,
      ),
      managementFee = feeCalculationContext.calculateFee(
        "MANAGEMENT_FEE",
        apt.area,
        rate.managementUnitPrice,
      );
    if (
      !Number.isSafeInteger(serviceFee + managementFee) ||
      serviceFee + managementFee > 99999999999999
    )
      throw new AppError(422, "Tổng phải thu vượt giới hạn.");
    eligible.push({
      apartmentId: apt.id,
      householdId: h.id,
      roomNumber: apt.room_number,
      payerName: head.full_name,
      area: Number(apt.area),
      serviceUnitPrice: rate.serviceUnitPrice,
      managementUnitPrice: rate.managementUnitPrice,
      serviceFee,
      managementFee,
      totalDue: serviceFee + managementFee,
    });
  }
  return {
    eligible,
    skipped,
    blocked,
    totals: {
      eligibleCount: eligible.length,
      skippedCount: skipped.length,
      blockedCount: blocked.length,
      totalDue: eligible.reduce((a, b) => a + b.totalDue, 0),
    },
    fingerprint: fingerprint({ p, rateId: rate.id, eligible, skipped, blocked }),
  };
}
export async function previewBills(input, actor) {
  allow(actor, ["ADMIN", "ACCOUNTANT"]);
  const p = period(input?.period),
    replaces =
      input?.replacesBillId !== undefined &&
      input?.replacesBillId !== null &&
      input?.replacesBillId !== ""
        ? id(input.replacesBillId)
        : null;
  return transaction(async (c) => {
    const data = await source(p, c, replaces, false),
      expiresAt = Date.now() + 600000;
    return {
      ...data,
      period: p,
      fingerprint: undefined,
      expiresAt: new Date(expiresAt).toISOString(),
      previewToken: sign({
        actorId: actor.id,
        period: p,
        replacesBillId: replaces,
        fingerprint: data.fingerprint,
        expiresAt,
      }),
    };
  });
}
async function insertBill(c, p, e, revision = 1, replaces = null) {
  const [result] = await c.query(
    `INSERT INTO apartment_bills(period_code,apartment_id,household_id,room_number_snapshot,payer_name_snapshot,area_snapshot,service_unit_price,management_unit_price,service_fee,management_fee,total_due,debt_amount,revision,replaces_bill_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      p,
      e.apartmentId,
      e.householdId,
      e.roomNumber,
      e.payerName,
      e.area,
      e.serviceUnitPrice,
      e.managementUnitPrice,
      e.serviceFee,
      e.managementFee,
      e.totalDue,
      e.totalDue,
      revision,
      replaces,
    ],
  );
  return billById(result.insertId, c);
}
export async function generateBillingPeriod(input, actor) {
  allow(actor, ["ADMIN", "ACCOUNTANT"]);
  const p = period(input?.period),
    claims = verify(input?.previewToken, actor, p, null);
  try {
    return await transaction(async (c) => {
      const data = await source(p, c);
      verify(input?.previewToken, actor, p, null);
      if (data.fingerprint !== claims.fingerprint)
        throw new AppError(409, "Dữ liệu đã thay đổi; vui lòng xem trước lại.");
      if (data.blocked.length > 0)
        throw new AppError(
          422,
          `Không thể phát hành: căn ${data.blocked.map((b) => b.roomNumber).join(", ")} còn nhân khẩu cư trú nhưng thiếu Chủ hộ đang cư trú. Vui lòng cập nhật Chủ hộ trước.`,
        );
      if (
        await one(
          `SELECT id FROM apartment_bills WHERE period_code=? LIMIT 1 FOR UPDATE`,
          [p],
          c,
        )
      )
        throw new AppError(
          409,
          "Kỳ này đã phát hành; dùng thao tác sửa sai hóa đơn.",
        );
      if (!data.eligible.length)
        throw new AppError(422, "Không có căn hộ đủ điều kiện phát hành.");
      const bills = [];
      for (const e of data.eligible) bills.push(await insertBill(c, p, e));
      await recordAuditInTransaction(c, {
        actorId: actor.id,
        action: "GENERATE_BILLS",
        entityType: "APARTMENT_BILL",
        afterData: {
          period: p,
          billIds: bills.map((b) => b.id),
          totals: data.totals,
        },
        summary: `Phát hành kỳ ${p}`,
      });
      return { period: p, bills, totals: data.totals };
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY")
      throw new AppError(409, "Kỳ hoặc hóa đơn đã được phát hành.");
    throw err;
  }
}
async function cancelLocked(c, b, reason, actor) {
  if (b.lifecycleStatus !== "ISSUED")
    throw new AppError(409, "Hóa đơn đã hủy.");
  if (
    await one(
      `SELECT id FROM fee_payments WHERE apartment_bill_id=? AND status='VALID' LIMIT 1 FOR UPDATE`,
      [b.id],
      c,
    )
  )
    throw new AppError(
      409,
      "Còn khoản thu hợp lệ; cần xử lý khoản thu trước khi hủy hóa đơn.",
    );
  await c.query(
    `UPDATE apartment_bills SET lifecycle_status='CANCELLED',cancel_reason=?,cancelled_by=?,cancelled_at=CURRENT_TIMESTAMP WHERE id=?`,
    [reason, actor.id, b.id],
  );
  await recordAuditInTransaction(c, {
    actorId: actor.id,
    action: "UPDATE",
    entityType: "APARTMENT_BILL",
    entityId: b.id,
    beforeData: b,
    afterData: await billById(b.id, c),
    reason,
    summary: "Hủy hóa đơn sai",
  });
}
export async function cancelBill(billId, input, actor) {
  allow(actor, ["ADMIN", "ACCOUNTANT"]);
  const reason = text(input?.reason, "Lý do", 255, true);
  return transaction(async (c) => {
    const b = await billById(id(billId), c, true);
    if (!b) throw new AppError(404, "Không tìm thấy hóa đơn.");
    await cancelLocked(c, b, reason, actor);
    return { bill: await billById(b.id, c) };
  });
}
export async function replaceBill(billId, input, actor) {
  allow(actor, ["ADMIN", "ACCOUNTANT"]);
  const target = id(billId),
    reason = text(input?.reason, "Lý do", 255, true),
    original = await billById(target);
  if (!original) throw new AppError(404, "Không tìm thấy hóa đơn.");
  const claims = verify(input?.previewToken, actor, original.period, target);
  return transaction(async (c) => {
    const data = await source(original.period, c, target);
    verify(input?.previewToken, actor, original.period, target);
    if (data.fingerprint !== claims.fingerprint)
      throw new AppError(409, "Dữ liệu đã thay đổi; vui lòng xem trước lại.");
    if (data.blocked.length > 0)
      throw new AppError(
        422,
        `Không thể phát hành: căn ${data.blocked.map((b) => b.roomNumber).join(", ")} còn nhân khẩu cư trú nhưng thiếu Chủ hộ đang cư trú. Vui lòng cập nhật Chủ hộ trước.`,
      );
    if (data.eligible.length !== 1)
      throw new AppError(422, "Căn hộ không đủ điều kiện phát hành thay thế.");
    const b = await billById(target, c, true);
    if (!b || b.period !== original.period)
      throw new AppError(404, "Không tìm thấy hóa đơn.");
    if (Number(data.eligible[0].householdId) !== Number(b.householdId))
      throw new AppError(
        409,
        "Hóa đơn thay thế phải thuộc đúng hộ gia đình của hóa đơn gốc.",
      );
    const latest = Number(
      (
        await one(
          `SELECT COALESCE(MAX(revision),0) n FROM apartment_bills WHERE period_code=? AND apartment_id=? FOR UPDATE`,
          [b.period, b.apartmentId],
          c,
        )
      ).n,
    );
    if (b.revision !== latest)
      throw new AppError(
        409,
        "Hóa đơn đã có phiên bản mới; mở bản mới nhất để sửa.",
      );
    if (b.lifecycleStatus === "ISSUED") await cancelLocked(c, b, reason, actor);
    else if (
      await one(
        "SELECT id FROM fee_payments WHERE apartment_bill_id=? AND status='VALID' LIMIT 1 FOR UPDATE",
        [b.id],
        c,
      )
    )
      throw new AppError(409, "Hóa đơn còn khoản thu hợp lệ.");
    const bill = await insertBill(
      c,
      b.period,
      data.eligible[0],
      latest + 1,
      b.id,
    );
    await recordAuditInTransaction(c, {
      actorId: actor.id,
      action: "CREATE",
      entityType: "APARTMENT_BILL",
      entityId: bill.id,
      afterData: bill,
      reason,
      summary: "Phát hành thay thế hóa đơn",
    });
    return { cancelledBillId: b.id, bill };
  });
}
export async function getBillNotice(billId, actor) {
  const numericBillId = id(billId);
  const residentHhId =
    actor?.role === "RESIDENT" ? await residentHousehold(actor) : null;
  const bill = await billById(numericBillId);
  if (!bill) throw new AppError(404, "Không tìm thấy hóa đơn.");
  if (residentHhId !== null) {
    if (residentHhId !== Number(bill.householdId))
      throw new AppError(404, "Không tìm thấy chứng từ.");
  } else {
    await checkDocumentAccess(actor, bill.householdId);
  }
  const prior = await one(
    "SELECT COALESCE(SUM(debt_amount),0) n FROM apartment_bills WHERE household_id=? AND period_code<? AND lifecycle_status='ISSUED'",
    [bill.householdId, bill.period],
  );
  return {
    notice: {
      bill,
      generatedAt: new Date().toISOString(),
      cancelled: bill.lifecycleStatus === "CANCELLED",
      priorPeriodsDebt: Number(prior.n),
      totalAccumulatedDebt:
        Number(prior.n) +
        (bill.lifecycleStatus === "ISSUED" ? bill.debtAmount : 0),
    },
  };
}
export async function getNotices(p, input, actor) {
  allow(actor);
  period(p);
  const ids = String(input || "")
    .split(",")
    .map(id);
  if (!ids.length || ids.length > 100 || new Set(ids).size !== ids.length)
    throw new AppError(400, "Chọn từ 1 đến 100 hóa đơn khác nhau.");
  const placeholders = ids.map(() => "?").join(",");
  const billRows = await rows(
    `SELECT * FROM apartment_bills WHERE id IN (${placeholders})`,
    ids,
  );
  const byId = new Map();
  for (const row of billRows) {
    const b = rowToCamel(row);
    b.period = b.periodCode;
    byId.set(b.id, b);
  }
  const orderedBills = [];
  for (const n of ids) {
    const bill = byId.get(n);
    if (!bill) throw new AppError(404, "Không tìm thấy hóa đơn.");
    if (bill.period !== p)
      throw new AppError(400, "Hóa đơn không cùng kỳ.");
    orderedBills.push(bill);
  }
  const householdIds = [...new Set(orderedBills.map((b) => b.householdId))];
  const priorRows = await rows(
    `SELECT household_id, COALESCE(SUM(debt_amount),0) n
     FROM apartment_bills
     WHERE household_id IN (${householdIds.map(() => "?").join(",")})
       AND period_code<?
       AND lifecycle_status='ISSUED'
     GROUP BY household_id`,
    [...householdIds, p],
  );
  const priorMap = new Map(
    priorRows.map((r) => [Number(r.household_id), Number(r.n)]),
  );
  const generatedAt = new Date().toISOString();
  const notices = orderedBills.map((bill) => {
    const priorPeriodsDebt = priorMap.get(Number(bill.householdId)) || 0;
    return {
      bill,
      generatedAt,
      cancelled: bill.lifecycleStatus === "CANCELLED",
      priorPeriodsDebt,
      totalAccumulatedDebt:
        priorPeriodsDebt +
        (bill.lifecycleStatus === "ISSUED" ? Number(bill.debtAmount) : 0),
    };
  });
  return { notices };
}
