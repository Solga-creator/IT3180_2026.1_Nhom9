import { pool } from "../config/database.js";

function toBillingPeriod(row) {
  if (!row) return null;
  return {
    id: row.id,
    periodCode: row.period_code,
    month: Number(row.month),
    year: Number(row.year),
    status: row.status,
    generatedBy: row.generated_by,
    generatedByName: row.generated_by_name || null,
    createdAt: row.created_at,
  };
}

export async function listBillingPeriods() {
  const [rows] = await pool.query(
    `SELECT
      bp.id,
      bp.period_code,
      bp.month,
      bp.year,
      bp.status,
      bp.generated_by,
      u.full_name AS generated_by_name,
      bp.created_at
     FROM billing_periods bp
     LEFT JOIN users u ON u.id = bp.generated_by
     ORDER BY bp.year DESC, bp.month DESC, bp.id DESC`,
  );
  return rows.map(toBillingPeriod);
}

export async function findBillingPeriodByCode(periodCode, executor = pool) {
  const [rows] = await executor.query(
    `SELECT
      bp.id,
      bp.period_code,
      bp.month,
      bp.year,
      bp.status,
      bp.generated_by,
      u.full_name AS generated_by_name,
      bp.created_at
     FROM billing_periods bp
     LEFT JOIN users u ON u.id = bp.generated_by
     WHERE bp.period_code = ?`,
    [periodCode],
  );
  return toBillingPeriod(rows[0]);
}

export async function createBillingPeriod(
  { periodCode, month, year, generatedBy },
  executor = pool,
) {
  const [result] = await executor.query(
    `INSERT INTO billing_periods (
      period_code,
      month,
      year,
      generated_by
    )
    VALUES (?, ?, ?, ?)`,
    [periodCode, month, year, generatedBy],
  );
  return result.insertId;
}
