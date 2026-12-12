// Six financial tables from the accepted S2 contract. MySQL DDL is resumable,
// not transactional: each CREATE is idempotent and existing legacy data is kept.
export async function migrateSprint2(db) {
  const [legacy] =
    await db.query(`SELECT COLUMN_NAME FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'fee_rate_configs' AND column_name = 'fee_type_id'`);
  if (legacy.length)
    throw new Error(
      "Phát hiện schema S2 cũ của Nhật. Dừng migration để bảo toàn chứng từ; cần chuyển đổi có backup và đối soát trước khi chạy bản tích hợp.",
    );
  const definitions = [
    `fee_rate_configs (
      id INT AUTO_INCREMENT PRIMARY KEY, service_unit_price DECIMAL(12,2) NOT NULL,
      management_unit_price DECIMAL(12,2) NOT NULL, effective_from DATE NOT NULL,
      note VARCHAR(255), updated_by INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_s2_rate_date(effective_from,id),
      CONSTRAINT s2_rate_actor FOREIGN KEY(updated_by) REFERENCES users(id) ON DELETE RESTRICT)`,
    `apartment_bills (
      id INT AUTO_INCREMENT PRIMARY KEY, period_code CHAR(7) NOT NULL,
      apartment_id INT NOT NULL, household_id INT NOT NULL,
      room_number_snapshot VARCHAR(50) NOT NULL, payer_name_snapshot VARCHAR(120) NOT NULL,
      area_snapshot DECIMAL(10,2) NOT NULL, service_unit_price DECIMAL(12,2) NOT NULL,
      management_unit_price DECIMAL(12,2) NOT NULL, service_fee DECIMAL(14,0) NOT NULL,
      management_fee DECIMAL(14,0) NOT NULL, total_due DECIMAL(14,0) NOT NULL,
      service_paid DECIMAL(14,0) NOT NULL DEFAULT 0, management_paid DECIMAL(14,0) NOT NULL DEFAULT 0,
      total_paid DECIMAL(14,0) NOT NULL DEFAULT 0, debt_amount DECIMAL(14,0) NOT NULL,
      status ENUM('UNPAID','PARTIAL','PAID') NOT NULL DEFAULT 'UNPAID',
      lifecycle_status ENUM('ISSUED','CANCELLED') NOT NULL DEFAULT 'ISSUED', revision INT NOT NULL DEFAULT 1,
      replaces_bill_id INT, cancel_reason VARCHAR(255), cancelled_by INT, cancelled_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      active_apartment_id INT GENERATED ALWAYS AS (CASE WHEN lifecycle_status='ISSUED' THEN apartment_id ELSE NULL END) STORED,
      UNIQUE KEY uq_s2_revision(period_code,apartment_id,revision), UNIQUE KEY uq_s2_active(period_code,active_apartment_id),
      INDEX idx_s2_household_period(household_id,period_code),
      CONSTRAINT s2_bill_apartment FOREIGN KEY(apartment_id) REFERENCES apartments(id) ON DELETE RESTRICT,
      CONSTRAINT s2_bill_household FOREIGN KEY(household_id) REFERENCES households(id) ON DELETE RESTRICT,
      CONSTRAINT s2_bill_replaces FOREIGN KEY(replaces_bill_id) REFERENCES apartment_bills(id) ON DELETE RESTRICT,
      CONSTRAINT s2_bill_cancel_actor FOREIGN KEY(cancelled_by) REFERENCES users(id) ON DELETE RESTRICT)`,
    `fee_payments (
      id INT AUTO_INCREMENT PRIMARY KEY, apartment_bill_id INT NOT NULL, apartment_id INT NOT NULL,
      idempotency_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      request_fingerprint CHAR(64) NOT NULL, receipt_number VARCHAR(50) NOT NULL,
      room_number_snapshot VARCHAR(50) NOT NULL, payer_name_snapshot VARCHAR(120) NOT NULL,
      amount DECIMAL(14,0) NOT NULL, service_paid_amount DECIMAL(14,0) NOT NULL, management_paid_amount DECIMAL(14,0) NOT NULL,
      payment_method ENUM('CASH','BANK_TRANSFER') NOT NULL, note VARCHAR(255), recorded_by INT NOT NULL,
      status ENUM('VALID','VOIDED') NOT NULL DEFAULT 'VALID', void_reason VARCHAR(255), voided_by INT, voided_at TIMESTAMP NULL,
      paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_s2_payment_key(idempotency_key), UNIQUE KEY uq_s2_payment_receipt(receipt_number),
      INDEX idx_s2_payment_bill(apartment_bill_id,status), INDEX idx_s2_payment_date(paid_at),
      CONSTRAINT s2_payment_bill FOREIGN KEY(apartment_bill_id) REFERENCES apartment_bills(id) ON DELETE RESTRICT,
      CONSTRAINT s2_payment_apartment FOREIGN KEY(apartment_id) REFERENCES apartments(id) ON DELETE RESTRICT,
      CONSTRAINT s2_payment_actor FOREIGN KEY(recorded_by) REFERENCES users(id) ON DELETE RESTRICT,
      CONSTRAINT s2_payment_void_actor FOREIGN KEY(voided_by) REFERENCES users(id) ON DELETE RESTRICT)`,
    `voluntary_campaigns (
      id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(150) NOT NULL, fund_code VARCHAR(50) NOT NULL,
      description TEXT, start_date DATE NOT NULL, end_date DATE NOT NULL,
      status ENUM('OPEN','CLOSED') NOT NULL DEFAULT 'OPEN', created_by INT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_s2_campaign_date(start_date,id),
      CONSTRAINT s2_campaign_actor FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT)`,
    `voluntary_contributions (
      id INT AUTO_INCREMENT PRIMARY KEY, campaign_id INT NOT NULL, apartment_id INT NOT NULL, household_id INT NOT NULL,
      room_number_snapshot VARCHAR(50) NOT NULL, payer_name_snapshot VARCHAR(120) NOT NULL,
      campaign_name_snapshot VARCHAR(150) NOT NULL, fund_code_snapshot VARCHAR(50) NOT NULL,
      amount DECIMAL(14,0) NOT NULL, payment_method ENUM('CASH','BANK_TRANSFER') NOT NULL, note VARCHAR(255),
      idempotency_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, request_fingerprint CHAR(64) NOT NULL,
      receipt_number VARCHAR(50) NOT NULL, recorded_by INT NOT NULL,
      status ENUM('VALID','VOIDED') NOT NULL DEFAULT 'VALID', void_reason VARCHAR(255), voided_by INT, voided_at TIMESTAMP NULL,
      contributed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_s2_contribution_key(idempotency_key), UNIQUE KEY uq_s2_contribution_receipt(receipt_number),
      INDEX idx_s2_contribution_campaign(campaign_id,status), INDEX idx_s2_contribution_date(contributed_at),
      CONSTRAINT s2_contribution_campaign FOREIGN KEY(campaign_id) REFERENCES voluntary_campaigns(id) ON DELETE RESTRICT,
      CONSTRAINT s2_contribution_apartment FOREIGN KEY(apartment_id) REFERENCES apartments(id) ON DELETE RESTRICT,
      CONSTRAINT s2_contribution_household FOREIGN KEY(household_id) REFERENCES households(id) ON DELETE RESTRICT,
      CONSTRAINT s2_contribution_actor FOREIGN KEY(recorded_by) REFERENCES users(id) ON DELETE RESTRICT,
      CONSTRAINT s2_contribution_void_actor FOREIGN KEY(voided_by) REFERENCES users(id) ON DELETE RESTRICT)`,
    `audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY, actor_id INT NULL, action VARCHAR(30) NOT NULL,
      entity_type VARCHAR(50) NOT NULL, entity_id INT NULL, before_data JSON NULL, after_data JSON NULL,
      reason VARCHAR(255), summary VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_s2_audit_time(created_at,id), INDEX idx_s2_audit_entity(entity_type,entity_id),
      CONSTRAINT s2_audit_actor FOREIGN KEY(actor_id) REFERENCES users(id) ON DELETE RESTRICT)`,
  ];
  for (const definition of definitions)
    await db.query(`CREATE TABLE IF NOT EXISTS ${definition}`);
}
