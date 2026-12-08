import { pool } from "../config/database.js";

function parseJsonColumn(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function toAuditLog(row) {
  if (!row) return null;
  return {
    id: row.id,
    actorId: row.actor_id,
    actorUsername: row.actor_username || null,
    actorFullName: row.actor_full_name || null,
    actorRole: row.actor_role || null,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    oldValues: parseJsonColumn(row.old_values),
    newValues: parseJsonColumn(row.new_values),
    createdAt: row.created_at,
  };
}

export async function createAuditLog({
  actorId = null,
  action,
  entityType,
  entityId = null,
  oldValues = null,
  newValues = null,
}) {
  const [result] = await pool.query(
    `INSERT INTO audit_logs (
      actor_id,
      action,
      entity_type,
      entity_id,
      old_values,
      new_values
    )
    VALUES (?, ?, ?, ?, ?, ?)`,
    [
      actorId,
      action,
      entityType,
      entityId,
      oldValues === null ? null : JSON.stringify(oldValues),
      newValues === null ? null : JSON.stringify(newValues),
    ],
  );
  return result.insertId;
}

export async function listAuditLogs({
  entity = "",
  action = "",
  limit = 100,
} = {}) {
  const conditions = [];
  const params = [];

  if (entity) {
    conditions.push("al.entity_type = ?");
    params.push(entity);
  }
  if (action) {
    conditions.push("al.action = ?");
    params.push(action);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
  params.push(safeLimit);

  const [rows] = await pool.query(
    `SELECT
      al.id,
      al.actor_id,
      u.username AS actor_username,
      u.full_name AS actor_full_name,
      u.role AS actor_role,
      al.action,
      al.entity_type,
      al.entity_id,
      al.old_values,
      al.new_values,
      al.created_at
     FROM audit_logs al
     LEFT JOIN users u ON u.id = al.actor_id
     ${whereClause}
     ORDER BY al.created_at DESC, al.id DESC
     LIMIT ?`,
    params,
  );
  return rows.map(toAuditLog);
}
