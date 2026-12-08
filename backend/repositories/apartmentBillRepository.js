import { pool } from "../config/database.js";

function toApartmentBill(row) {
  if (!row) return null;
  return {
    id: row.id,
    billingPeriodId: row.billing_period_id,
    periodCode: row.period_code || null,
    month: row.month === undefined ? null : Number(row.month),
    year: row.year === undefined ? null : Number(row.year),
    apartmentId: row.apartment_id,
    roomNumber: row.room_number,
    householdId: row.household_id,
    headResidentName: row.head_resident_name || null,
    areaSnapshot: Number(row.area_snapshot),
    totalDue: Number(row.total_due),
    totalPaid: Number(row.total_paid),
    debtAmount: Number(row.debt_amount),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listApartmentsWithHousehold(executor = pool) {
  const [rows] = await executor.query(
    `SELECT
      a.id AS apartment_id,
      a.room_number,
      a.area,
      h.id AS household_id,
      r.full_name AS head_resident_name
     FROM apartments a
     LEFT JOIN households h ON h.apartment_id = a.id
     LEFT JOIN residents r ON r.id = h.head_resident_id
     ORDER BY a.room_number ASC, a.id ASC`,
  );
  return rows.map((row) => ({
    apartmentId: row.apartment_id,
    roomNumber: row.room_number,
    area: Number(row.area),
    householdId: row.household_id || null,
    headResidentName: row.head_resident_name || null,
  }));
}

export async function createApartmentBill(
  {
    billingPeriodId,
    apartmentId,
    householdId,
    areaSnapshot,
    totalDue,
    totalPaid = 0,
    debtAmount,
    status = "UNPAID",
  },
  executor = pool,
) {
  const [result] = await executor.query(
    `INSERT INTO apartment_bills (
      billing_period_id,
      apartment_id,
      household_id,
      area_snapshot,
      total_due,
      total_paid,
      debt_amount,
      status
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      billingPeriodId,
      apartmentId,
      householdId || null,
      areaSnapshot,
      totalDue,
      totalPaid,
      debtAmount,
      status,
    ],
  );
  return result.insertId;
}

export async function listBillsByPeriodCode(periodCode) {
  const [rows] = await pool.query(
    `SELECT
      ab.id,
      ab.billing_period_id,
      bp.period_code,
      bp.month,
      bp.year,
      ab.apartment_id,
      a.room_number,
      ab.household_id,
      r.full_name AS head_resident_name,
      ab.area_snapshot,
      ab.total_due,
      ab.total_paid,
      ab.debt_amount,
      ab.status,
      ab.created_at,
      ab.updated_at
     FROM apartment_bills ab
     JOIN billing_periods bp ON bp.id = ab.billing_period_id
     JOIN apartments a ON a.id = ab.apartment_id
     LEFT JOIN households h ON h.id = ab.household_id
     LEFT JOIN residents r ON r.id = h.head_resident_id
     WHERE bp.period_code = ?
     ORDER BY a.room_number ASC, ab.id ASC`,
    [periodCode],
  );
  return rows.map(toApartmentBill);
}

export async function findBillById(billId, executor = pool) {
  const [rows] = await executor.query(
    `SELECT
      ab.id,
      ab.billing_period_id,
      bp.period_code,
      bp.month,
      bp.year,
      ab.apartment_id,
      a.room_number,
      ab.household_id,
      r.full_name AS head_resident_name,
      ab.area_snapshot,
      ab.total_due,
      ab.total_paid,
      ab.debt_amount,
      ab.status,
      ab.created_at,
      ab.updated_at
     FROM apartment_bills ab
     JOIN billing_periods bp ON bp.id = ab.billing_period_id
     JOIN apartments a ON a.id = ab.apartment_id
     LEFT JOIN households h ON h.id = ab.household_id
     LEFT JOIN residents r ON r.id = h.head_resident_id
     WHERE ab.id = ?`,
    [billId],
  );
  return toApartmentBill(rows[0]);
}

export async function findBillForUpdate(billId, executor) {
  const [rows] = await executor.query(
    `SELECT
      id,
      billing_period_id,
      apartment_id,
      household_id,
      area_snapshot,
      total_due,
      total_paid,
      debt_amount,
      status
     FROM apartment_bills
     WHERE id = ?
     FOR UPDATE`,
    [billId],
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    billingPeriodId: rows[0].billing_period_id,
    apartmentId: rows[0].apartment_id,
    householdId: rows[0].household_id,
    areaSnapshot: Number(rows[0].area_snapshot),
    totalDue: Number(rows[0].total_due),
    totalPaid: Number(rows[0].total_paid),
    debtAmount: Number(rows[0].debt_amount),
    status: rows[0].status,
  };
}

export async function updateBillTotals(
  billId,
  { totalPaid, debtAmount, status },
  executor = pool,
) {
  await executor.query(
    `UPDATE apartment_bills
     SET total_paid = ?,
         debt_amount = ?,
         status = ?
     WHERE id = ?`,
    [totalPaid, debtAmount, status, billId],
  );
}

export async function listUnpaidBills(periodCode = null) {
  const params = [];
  const periodClause = periodCode ? "AND bp.period_code = ?" : "";
  if (periodCode) params.push(periodCode);

  const [rows] = await pool.query(
    `SELECT
      ab.id,
      ab.billing_period_id,
      bp.period_code,
      bp.month,
      bp.year,
      ab.apartment_id,
      a.room_number,
      ab.household_id,
      r.full_name AS head_resident_name,
      ab.area_snapshot,
      ab.total_due,
      ab.total_paid,
      ab.debt_amount,
      ab.status,
      ab.created_at,
      ab.updated_at
     FROM apartment_bills ab
     JOIN billing_periods bp ON bp.id = ab.billing_period_id
     JOIN apartments a ON a.id = ab.apartment_id
     LEFT JOIN households h ON h.id = ab.household_id
     LEFT JOIN residents r ON r.id = h.head_resident_id
     WHERE ab.status IN ('UNPAID', 'PARTIAL')
     ${periodClause}
     ORDER BY bp.year DESC, bp.month DESC, a.room_number ASC, ab.id ASC`,
    params,
  );
  return rows.map(toApartmentBill);
}
