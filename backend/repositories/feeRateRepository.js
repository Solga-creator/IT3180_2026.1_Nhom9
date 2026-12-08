import { pool } from "../config/database.js";

function toFeeRate(row) {
  if (!row) return null;
  return {
    id: row.id,
    feeTypeId: row.fee_type_id,
    code: row.code,
    name: row.name,
    unitPrice: Number(row.unit_price),
    effectiveFrom: row.effective_from,
    updatedBy: row.updated_by,
    updatedByName: row.updated_by_name || null,
    createdAt: row.created_at,
  };
}

export async function getCurrentRates(executor = pool) {
  const [rows] = await executor.query(
    `SELECT
      frc.id,
      ft.id AS fee_type_id,
      ft.code,
      ft.name,
      frc.unit_price,
      DATE_FORMAT(frc.effective_from, '%Y-%m-%d') AS effective_from,
      frc.updated_by,
      u.full_name AS updated_by_name,
      frc.created_at
     FROM fee_types ft
     JOIN fee_rate_configs frc ON frc.id = (
       SELECT c.id
       FROM fee_rate_configs c
       WHERE c.fee_type_id = ft.id
       ORDER BY c.effective_from DESC, c.id DESC
       LIMIT 1
     )
     LEFT JOIN users u ON u.id = frc.updated_by
     ORDER BY ft.id ASC`,
  );
  return rows.map(toFeeRate);
}

export async function listRateHistory(executor = pool) {
  const [rows] = await executor.query(
    `SELECT
      frc.id,
      frc.fee_type_id,
      ft.code,
      ft.name,
      frc.unit_price,
      DATE_FORMAT(frc.effective_from, '%Y-%m-%d') AS effective_from,
      frc.updated_by,
      u.full_name AS updated_by_name,
      frc.created_at
     FROM fee_rate_configs frc
     JOIN fee_types ft ON ft.id = frc.fee_type_id
     LEFT JOIN users u ON u.id = frc.updated_by
     ORDER BY frc.effective_from DESC, frc.id DESC`,
  );
  return rows.map(toFeeRate);
}

export async function createRateConfig(
  { feeTypeId, unitPrice, effectiveFrom, updatedBy },
  executor = pool,
) {
  const [result] = await executor.query(
    `INSERT INTO fee_rate_configs (
      fee_type_id,
      unit_price,
      effective_from,
      updated_by
    )
    VALUES (?, ?, ?, ?)`,
    [feeTypeId, unitPrice, effectiveFrom, updatedBy],
  );
  return result.insertId;
}
