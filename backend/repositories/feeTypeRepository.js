import { pool } from "../config/database.js";

function toFeeType(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    calculationUnit: row.calculation_unit,
    minPrice: Number(row.min_price),
    maxPrice: row.max_price === null ? null : Number(row.max_price),
    createdAt: row.created_at,
  };
}

export async function listFeeTypes(executor = pool) {
  const [rows] = await executor.query(
    `SELECT id, code, name, calculation_unit, min_price, max_price, created_at
     FROM fee_types
     ORDER BY id ASC`,
  );
  return rows.map(toFeeType);
}

export async function findFeeTypeByCode(code, executor = pool) {
  const [rows] = await executor.query(
    `SELECT id, code, name, calculation_unit, min_price, max_price, created_at
     FROM fee_types
     WHERE code = ?`,
    [code],
  );
  return toFeeType(rows[0]);
}

export async function findFeeTypeById(id, executor = pool) {
  const [rows] = await executor.query(
    `SELECT id, code, name, calculation_unit, min_price, max_price, created_at
     FROM fee_types
     WHERE id = ?`,
    [id],
  );
  return toFeeType(rows[0]);
}
