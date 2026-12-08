import { pool } from "../config/database.js";

function toBillItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    apartmentBillId: row.apartment_bill_id,
    feeTypeId: row.fee_type_id,
    feeCode: row.code,
    feeName: row.name,
    unitPrice: Number(row.unit_price),
    areaSnapshot: Number(row.area_snapshot),
    amount: Number(row.amount),
    createdAt: row.created_at,
  };
}

export async function createBillItem(
  { apartmentBillId, feeTypeId, unitPrice, areaSnapshot, amount },
  executor = pool,
) {
  const [result] = await executor.query(
    `INSERT INTO apartment_bill_items (
      apartment_bill_id,
      fee_type_id,
      unit_price,
      area_snapshot,
      amount
    )
    VALUES (?, ?, ?, ?, ?)`,
    [apartmentBillId, feeTypeId, unitPrice, areaSnapshot, amount],
  );
  return result.insertId;
}

export async function listBillItemsByBillId(billId, executor = pool) {
  const [rows] = await executor.query(
    `SELECT
      abi.id,
      abi.apartment_bill_id,
      abi.fee_type_id,
      ft.code,
      ft.name,
      abi.unit_price,
      abi.area_snapshot,
      abi.amount,
      abi.created_at
     FROM apartment_bill_items abi
     JOIN fee_types ft ON ft.id = abi.fee_type_id
     WHERE abi.apartment_bill_id = ?
     ORDER BY abi.id ASC`,
    [billId],
  );
  return rows.map(toBillItem);
}

export async function listBillItemsByBillIds(billIds) {
  if (!Array.isArray(billIds) || billIds.length === 0) return [];
  const placeholders = billIds.map(() => "?").join(", ");
  const [rows] = await pool.query(
    `SELECT
      abi.id,
      abi.apartment_bill_id,
      abi.fee_type_id,
      ft.code,
      ft.name,
      abi.unit_price,
      abi.area_snapshot,
      abi.amount,
      abi.created_at
     FROM apartment_bill_items abi
     JOIN fee_types ft ON ft.id = abi.fee_type_id
     WHERE abi.apartment_bill_id IN (${placeholders})
     ORDER BY abi.id ASC`,
    billIds,
  );
  return rows.map(toBillItem);
}
