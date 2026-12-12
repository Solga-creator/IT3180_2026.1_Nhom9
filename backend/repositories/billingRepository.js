import { pool } from "../config/database.js";
import { rowToCamel, pagination } from "../helpers/financial.js";

export async function rows(sql, params = [], c = pool) {
  const [result] = await c.query(sql, params);
  return result;
}
export async function one(sql, params = [], c = pool) {
  return (await rows(sql, params, c))[0] || null;
}
export async function mapped(sql, params = [], c = pool) {
  return (await rows(sql, params, c)).map(rowToCamel);
}
export async function paginated(sql, params = [], query = {}, c = pool) {
  const { page, pageSize } = pagination(query);
  const count = await one(
    `SELECT COUNT(*) n FROM (${sql}) page_count`,
    params,
    c,
  );
  const totalItems = Number(count?.n || 0);
  const items = await mapped(
    `${sql} LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize],
    c,
  );
  return {
    items,
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / pageSize),
    },
  };
}
export async function billById(billId, c = pool, lock = false) {
  const b = rowToCamel(
    await one(
      `SELECT * FROM apartment_bills WHERE id=?${lock ? " FOR UPDATE" : ""}`,
      [billId],
      c,
    ),
  );
  if (b) b.period = b.periodCode;
  return b;
}
export async function recordAuditInTransaction(
  c,
  {
    actorId,
    action,
    entityType,
    entityId = null,
    beforeData = null,
    afterData = null,
    reason = null,
    summary,
  },
) {
  await c.query(
    `INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,before_data,after_data,reason,summary) VALUES(?,?,?,?,?,?,?,?)`,
    [
      actorId,
      action,
      entityType,
      entityId,
      beforeData === null ? null : JSON.stringify(beforeData),
      afterData === null ? null : JSON.stringify(afterData),
      reason,
      summary,
    ],
  );
}
export async function recomputeBill(billId, c) {
  const totals = await one(
    `SELECT COALESCE(SUM(service_paid_amount),0) s, COALESCE(SUM(management_paid_amount),0) m
    FROM fee_payments WHERE apartment_bill_id=? AND status='VALID'`,
    [billId],
    c,
  );
  const bill = await billById(billId, c);
  const s = Number(totals.s),
    m = Number(totals.m),
    paid = s + m,
    debt = bill.totalDue - paid;
  await c.query(
    `UPDATE apartment_bills SET service_paid=?,management_paid=?,total_paid=?,debt_amount=?,status=? WHERE id=?`,
    [
      s,
      m,
      paid,
      debt,
      debt === 0 ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID",
      billId,
    ],
  );
  return billById(billId, c);
}
