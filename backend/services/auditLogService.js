import { paginated } from "../repositories/billingRepository.js";
import { AppError } from "../helpers/AppError.js";
import { allow, id, date, text } from "../helpers/financial.js";

function boundary(value, end) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const start = new Date(date(value) + "T00:00:00+07:00");
    return new Date(start.getTime() + (end ? 86400000 : 0));
  }
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    )
  )
    throw new AppError(400, "Mốc thời gian không hợp lệ.");
  date(value.slice(0, 10));
  const result = new Date(value);
  if (!Number.isFinite(result.getTime()))
    throw new AppError(400, "Mốc thời gian không hợp lệ.");
  return result;
}
export async function getAuditLogs(query = {}, actor) {
  allow(actor, ["ADMIN"]);
  const where = [],
    params = [];
  for (const [field, column] of [
    ["entityType", "entity_type"],
    ["action", "action"],
  ]) {
    const value =
      field === "entityType" ? query.entityType || query.entity : query[field];
    if (value) {
      where.push(`al.${column}=?`);
      params.push(text(value, field, 50, true).toUpperCase());
    }
  }
  if (query.actorId) {
    where.push("al.actor_id=?");
    params.push(id(query.actorId));
  }
  const from = query.from ? boundary(query.from, false) : null,
    to = query.to ? boundary(query.to, true) : null;
  if (from && to && from >= to)
    throw new AppError(400, "Khoảng thời gian không hợp lệ.");
  if (from) {
    where.push("al.created_at>=?");
    params.push(from);
  }
  if (to) {
    where.push("al.created_at<?");
    params.push(to);
  }
  return paginated(
    `SELECT al.*,u.full_name actor_full_name,u.username actor_username FROM audit_logs al LEFT JOIN users u ON u.id=al.actor_id ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY al.created_at DESC,al.id DESC`,
    params,
    query,
  );
}
