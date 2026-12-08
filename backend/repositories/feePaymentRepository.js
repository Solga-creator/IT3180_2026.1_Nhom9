import { pool } from "../config/database.js";

function toFeePayment(row) {
  if (!row) return null;
  return {
    id: row.id,
    apartmentBillId: row.apartment_bill_id,
    apartmentId: row.apartment_id,
    periodCode: row.period_code || null,
    roomNumber: row.room_number || null,
    amount: Number(row.amount),
    paymentMethod: row.payment_method,
    payerName: row.payer_name,
    recordedBy: row.recorded_by,
    recordedByName: row.recorded_by_name || null,
    paidAt: row.paid_at,
    note: row.note || "",
    receiptNumber: row.receipt_number || null,
  };
}

export async function createFeePayment(
  { apartmentBillId, apartmentId, amount, paymentMethod, payerName, recordedBy, note },
  executor = pool,
) {
  const [result] = await executor.query(
    `INSERT INTO fee_payments (
      apartment_bill_id,
      apartment_id,
      amount,
      payment_method,
      payer_name,
      recorded_by,
      note
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      apartmentBillId,
      apartmentId,
      amount,
      paymentMethod,
      payerName,
      recordedBy,
      note || null,
    ],
  );
  return result.insertId;
}

export async function sumPaymentsByBillId(billId, executor = pool) {
  const [rows] = await executor.query(
    `SELECT COALESCE(SUM(amount), 0) AS total_paid
     FROM fee_payments
     WHERE apartment_bill_id = ?`,
    [billId],
  );
  return Number(rows[0]?.total_paid || 0);
}

export async function listPaymentsByApartmentId(apartmentId) {
  const [rows] = await pool.query(
    `SELECT
      fp.id,
      fp.apartment_bill_id,
      fp.apartment_id,
      bp.period_code,
      a.room_number,
      fp.amount,
      fp.payment_method,
      fp.payer_name,
      fp.recorded_by,
      u.full_name AS recorded_by_name,
      fp.paid_at,
      fp.note,
      pr.receipt_number
     FROM fee_payments fp
     JOIN apartment_bills ab ON ab.id = fp.apartment_bill_id
     JOIN billing_periods bp ON bp.id = ab.billing_period_id
     JOIN apartments a ON a.id = fp.apartment_id
     LEFT JOIN users u ON u.id = fp.recorded_by
     LEFT JOIN payment_receipts pr
       ON pr.fee_payment_id = fp.id AND pr.doc_type = 'RECEIPT'
     WHERE fp.apartment_id = ?
     ORDER BY fp.paid_at DESC, fp.id DESC`,
    [apartmentId],
  );
  return rows.map(toFeePayment);
}

export async function listMandatorySummaryByPeriod(periodCode = null) {
  const params = [];
  const periodClause = periodCode ? "AND bp.period_code = ?" : "";
  if (periodCode) params.push(periodCode);

  const [rows] = await pool.query(
    `SELECT
      ft.id AS fee_type_id,
      ft.code AS fee_code,
      ft.name AS fee_name,
      COUNT(DISTINCT CASE WHEN ab.total_paid > 0 THEN ab.id ELSE NULL END) AS bill_count,
      COALESCE(SUM(
        CASE
          WHEN ab.total_due > 0 AND ab.total_paid > 0
          THEN ROUND(abi.amount * (ab.total_paid / ab.total_due), 2)
          ELSE 0
        END
      ), 0) AS collected_amount
     FROM fee_types ft
     LEFT JOIN apartment_bill_items abi ON abi.fee_type_id = ft.id
     LEFT JOIN apartment_bills ab ON ab.id = abi.apartment_bill_id
     LEFT JOIN billing_periods bp ON bp.id = ab.billing_period_id
     WHERE 1 = 1
     ${periodClause}
     GROUP BY ft.id, ft.code, ft.name
     ORDER BY ft.id ASC`,
    params,
  );

  const paymentParams = [];
  const paymentJoinClause = periodCode
    ? "JOIN apartment_bills ab ON ab.id = fp.apartment_bill_id JOIN billing_periods bp ON bp.id = ab.billing_period_id WHERE bp.period_code = ?"
    : "";
  if (periodCode) paymentParams.push(periodCode);

  const [totalRows] = await pool.query(
    `SELECT COALESCE(SUM(fp.amount), 0) AS total_collected
     FROM fee_payments fp
     ${paymentJoinClause}`,
    paymentParams,
  );

  return {
    items: rows.map((row) => ({
      feeTypeId: row.fee_type_id,
      feeCode: row.fee_code,
      feeName: row.fee_name,
      billCount: Number(row.bill_count || 0),
      collectedAmount: Math.round(Number(row.collected_amount || 0)),
    })),
    totalCollected: Math.round(Number(totalRows[0]?.total_collected || 0)),
  };
}
