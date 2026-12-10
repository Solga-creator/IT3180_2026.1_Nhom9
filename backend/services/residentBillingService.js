import {
  paginated,
  one,
  rows,
  billById,
} from "../repositories/billingRepository.js";
import { AppError } from "../helpers/AppError.js";
import { allow, id, period } from "../helpers/financial.js";
import { resolveEffectiveResidencyStatus } from "../repositories/residentRepository.js";

export async function residentHousehold(actor, c) {
  allow(actor, ["RESIDENT"]);
  const r = await one(
    `SELECT r.* FROM users u JOIN residents r ON r.id=u.resident_id WHERE u.id=? AND u.role='RESIDENT' AND u.account_status='ACTIVE'`,
    [actor.id],
    c,
  );
  if (!r) throw new AppError(403, "Tài khoản không còn gắn với hộ hợp lệ.");
  const events = await rows(
    `SELECT *,DATE_FORMAT(start_date,'%Y-%m-%d') start_date,DATE_FORMAT(end_date,'%Y-%m-%d') end_date FROM residency_events WHERE resident_id=? ORDER BY start_date DESC,id DESC`,
    [r.id],
    c,
  );
  if (resolveEffectiveResidencyStatus(r, events).currentStatus === "Chuyển đi")
    throw new AppError(
      403,
      "Nhân khẩu đã chuyển đi, quyền tra cứu hộ đã kết thúc.",
    );
  return Number(r.household_id);
}
export async function checkDocumentAccess(actor, householdId, c) {
  if (actor.role === "RESIDENT") {
    if ((await residentHousehold(actor, c)) !== Number(householdId))
      throw new AppError(404, "Không tìm thấy chứng từ.");
  } else allow(actor);
}
export async function getResidentBills(actor, query = {}) {
  const h = await residentHousehold(actor),
    where = ["household_id=?"],
    params = [h];
  if (query.period) {
    where.push("period_code=?");
    params.push(period(query.period));
  }
  if (query.status) {
    if (!["UNPAID", "PARTIAL", "PAID"].includes(query.status))
      throw new AppError(400, "Trạng thái không hợp lệ.");
    where.push("lifecycle_status='ISSUED'", "status=?");
    params.push(query.status);
  }
  const filter = where.join(" AND "),
    result = await paginated(
      `SELECT * FROM apartment_bills WHERE ${filter} ORDER BY period_code DESC,revision DESC,id DESC`,
      params,
      query,
    );
  for (const b of result.items) b.period = b.periodCode;
  const total = await one(
    `SELECT COALESCE(SUM(total_due),0) due,COALESCE(SUM(total_paid),0) paid,COALESCE(SUM(debt_amount),0) debt FROM apartment_bills WHERE ${filter} AND lifecycle_status='ISSUED'`,
    params,
  );
  return {
    ...result,
    totals: {
      totalDue: Number(total.due),
      totalPaid: Number(total.paid),
      debtAmount: Number(total.debt),
    },
  };
}
export async function getResidentBillReceipts(billId, actor, query = {}) {
  const numericBillId = id(billId);
  const residentHhId =
    actor?.role === "RESIDENT" ? await residentHousehold(actor) : null;
  const b = await billById(numericBillId);
  if (!b) throw new AppError(404, "Không tìm thấy hóa đơn.");
  if (residentHhId !== null) {
    if (residentHhId !== Number(b.householdId))
      throw new AppError(404, "Không tìm thấy chứng từ.");
  } else {
    await checkDocumentAccess(actor, b.householdId);
  }
  const result = await paginated(
    "SELECT * FROM fee_payments WHERE apartment_bill_id=? ORDER BY paid_at DESC,id DESC",
    [b.id],
    query,
  );
  return {
    ...result,
    items: result.items.map((p) => ({
      ...p,
      payment: p,
      bill: b,
      voided: p.status === "VOIDED",
    })),
    bill: b,
  };
}
export async function getResidentContributions(actor, query = {}) {
  const h = await residentHousehold(actor),
    where = ["household_id=?"],
    params = [h];
  if (query.campaignId) {
    where.push("campaign_id=?");
    params.push(id(query.campaignId));
  }
  const filter = where.join(" AND "),
    result = await paginated(
      `SELECT * FROM voluntary_contributions WHERE ${filter} ORDER BY contributed_at DESC,id DESC`,
      params,
      query,
    );
  const total = await one(
    `SELECT COALESCE(SUM(amount),0) n FROM voluntary_contributions WHERE ${filter} AND status='VALID'`,
    params,
  );
  return { ...result, totals: { totalContributed: Number(total.n) } };
}
