import { AppError } from "../helpers/AppError.js";
import { allow, id, period, text, pagination, escapeLike } from "../helpers/financial.js";
import { paginated, one } from "../repositories/billingRepository.js";
export function billFilters(query = {}, alias = "b") {
  pagination(query);
  const where = [],
    params = [];
  for (const [field, column] of [
    ["apartmentId", "apartment_id"],
    ["householdId", "household_id"],
  ])
    if (query[field] !== undefined && query[field] !== "") {
      where.push(`${alias}.${column}=?`);
      params.push(id(query[field]));
    }
  if (query.search) {
    const q = escapeLike(text(query.search, "Từ khóa", 120));
    where.push(
      `(${alias}.room_number_snapshot LIKE ? OR ${alias}.payer_name_snapshot LIKE ?)`,
    );
    params.push(`%${q}%`, `%${q}%`);
  }
  if (
    query.unpaidOnly !== undefined &&
    !["true", "false", true, false].includes(query.unpaidOnly)
  )
    throw new AppError(400, "Bộ lọc chưa nộp đủ không hợp lệ.");
  if (query.status) {
    if (!["UNPAID", "PARTIAL", "PAID"].includes(query.status))
      throw new AppError(400, "Trạng thái không hợp lệ.");
    where.push(`${alias}.status=?`);
    params.push(query.status);
  }
  if (query.unpaidOnly === true || query.unpaidOnly === "true") {
    if (query.status === "PAID")
      throw new AppError(400, "Bộ lọc trạng thái mâu thuẫn.");
    where.push(`${alias}.status IN ('UNPAID','PARTIAL')`);
  }
  return { where, params };
}
export const billTotals = (bills) =>
  bills.reduce(
    (a, b) => ({
      totalDue: a.totalDue + b.totalDue,
      totalPaid: a.totalPaid + b.totalPaid,
      currentPeriodDebt: a.currentPeriodDebt + b.debtAmount,
    }),
    { totalDue: 0, totalPaid: 0, currentPeriodDebt: 0 },
  );
export async function getBillingSummary(targetPeriod, query = {}, actor) {
  allow(actor);
  const p = period(targetPeriod),
    f = billFilters(query);
  if (query.apartmentId && query.householdId) {
    const h = await one("SELECT apartment_id FROM households WHERE id=?", [
      id(query.householdId),
    ]);
    if (!h || Number(h.apartment_id) !== id(query.apartmentId))
      throw new AppError(400, "Hộ không thuộc căn hộ đã chọn.");
  }
  const where = `b.period_code=? AND b.lifecycle_status='ISSUED' ${f.where.length ? "AND " + f.where.join(" AND ") : ""}`;
  const params = [p, ...f.params];
  const result = await paginated(
    `SELECT b.* FROM apartment_bills b WHERE ${where} ORDER BY b.room_number_snapshot,b.id`,
    params,
    query,
  );
  for (const b of result.items) b.period = b.periodCode;
  const sum = await one(
    `SELECT COALESCE(SUM(b.total_due),0) due,COALESCE(SUM(b.total_paid),0) paid,COALESCE(SUM(b.debt_amount),0) debt FROM apartment_bills b WHERE ${where}`,
    params,
  );
  const priorFilters = billFilters(
    {
      apartmentId: query.apartmentId,
      householdId: query.householdId,
      search: query.search,
    },
    "old",
  );
  const priorWhere = `old.lifecycle_status='ISSUED' AND old.period_code<? AND old.debt_amount>0 ${priorFilters.where.length ? "AND " + priorFilters.where.join(" AND ") : ""}`;
  const prior = await one(
    `SELECT COALESCE(SUM(old.debt_amount),0) n FROM apartment_bills old WHERE ${priorWhere}`,
    [p, ...priorFilters.params],
  );
  const totals = {
    totalDue: Number(sum.due),
    totalPaid: Number(sum.paid),
    currentPeriodDebt: Number(sum.debt),
    priorPeriodsDebt: Number(prior.n),
  };
  totals.totalAccumulatedDebt =
    totals.currentPeriodDebt + totals.priorPeriodsDebt;
  return { ...result, period: p, totals };
}
