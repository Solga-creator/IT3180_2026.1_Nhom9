import { pool } from "../config/database.js";

function toReceipt(row) {
  if (!row) return null;
  return {
    id: row.id,
    receiptNumber: row.receipt_number,
    docType: row.doc_type,
    apartmentBillId: row.apartment_bill_id,
    feePaymentId: row.fee_payment_id,
    issuedBy: row.issued_by,
    issuedByName: row.issued_by_name || null,
    issuedAt: row.issued_at,
  };
}

export async function createReceipt(
  { receiptNumber, docType, apartmentBillId, feePaymentId = null, issuedBy },
  executor = pool,
) {
  const [result] = await executor.query(
    `INSERT INTO payment_receipts (
      receipt_number,
      doc_type,
      apartment_bill_id,
      fee_payment_id,
      issued_by
    )
    VALUES (?, ?, ?, ?, ?)`,
    [receiptNumber, docType, apartmentBillId, feePaymentId, issuedBy],
  );
  return {
    id: result.insertId,
    receiptNumber,
    docType,
    apartmentBillId,
    feePaymentId,
    issuedBy,
  };
}

export async function findNoticeByBillId(billId, executor = pool) {
  const [rows] = await executor.query(
    `SELECT
      pr.id,
      pr.receipt_number,
      pr.doc_type,
      pr.apartment_bill_id,
      pr.fee_payment_id,
      pr.issued_by,
      u.full_name AS issued_by_name,
      pr.issued_at
     FROM payment_receipts pr
     LEFT JOIN users u ON u.id = pr.issued_by
     WHERE pr.apartment_bill_id = ?
       AND pr.doc_type = 'NOTICE'
     ORDER BY pr.id DESC
     LIMIT 1`,
    [billId],
  );
  return toReceipt(rows[0]);
}

export async function findReceiptByPaymentId(paymentId, executor = pool) {
  const [rows] = await executor.query(
    `SELECT
      pr.id,
      pr.receipt_number,
      pr.doc_type,
      pr.apartment_bill_id,
      pr.fee_payment_id,
      pr.issued_by,
      u.full_name AS issued_by_name,
      pr.issued_at
     FROM payment_receipts pr
     LEFT JOIN users u ON u.id = pr.issued_by
     WHERE pr.fee_payment_id = ?
       AND pr.doc_type = 'RECEIPT'
     ORDER BY pr.id DESC
     LIMIT 1`,
    [paymentId],
  );
  return toReceipt(rows[0]);
}
