import mysql from "mysql2/promise";
import { debug } from "../helpers/debug.js";

export const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "bluemoon_se09",
  waitForConnections: true,
  connectionLimit: 10,
  ...(process.env.DB_SSL === "true"
    ? { ssl: { rejectUnauthorized: false } }
    : {}),
});

export async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(50) NOT NULL UNIQUE,
      full_name VARCHAR(120) NOT NULL,
      phone VARCHAR(30) NULL,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('ADMIN', 'ACCOUNTANT', 'TREASURER', 'BQT', 'RESIDENT') NOT NULL DEFAULT 'BQT',
      resident_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const [phoneColumn] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'users'
       AND column_name = 'phone'`,
  );
  if (phoneColumn[0].n === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN phone VARCHAR(30) NULL AFTER full_name",
    );
  }
  const [roleColumn] = await pool.query(
    `SELECT COLUMN_TYPE AS columnType
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'users'
       AND column_name = 'role'`,
  );
  if (
    roleColumn[0] &&
    (
      !String(roleColumn[0].columnType).includes("RESIDENT") ||
      !String(roleColumn[0].columnType).includes("ACCOUNTANT") ||
      !String(roleColumn[0].columnType).includes("TREASURER")
    )
  ) {
    await pool.query(
      "ALTER TABLE users MODIFY role ENUM('ADMIN', 'ACCOUNTANT', 'TREASURER', 'BQT', 'RESIDENT') NOT NULL DEFAULT 'BQT'",
    );
  }
  const [residentColumn] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'users'
       AND column_name = 'resident_id'`,
  );
  if (residentColumn[0].n === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN resident_id INT NULL AFTER role",
    );
  }
  const [residentKey] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = 'users'
       AND index_name = 'uq_users_resident'`,
  );
  if (residentKey[0].n === 0) {
    await pool.query(
      "ALTER TABLE users ADD UNIQUE KEY uq_users_resident (resident_id)",
    );
  }
  debug("migrated users table");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS apartments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      room_number VARCHAR(50) NOT NULL UNIQUE,
      area DECIMAL(10, 2) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  debug("migrated apartments table");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS households (
      id INT AUTO_INCREMENT PRIMARY KEY,
      apartment_id INT NOT NULL UNIQUE,
      head_resident_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_households_apartment
        FOREIGN KEY (apartment_id) REFERENCES apartments(id)
        ON DELETE CASCADE
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS residents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      household_id INT NOT NULL,
      full_name VARCHAR(120) NOT NULL,
      birth_date DATE NOT NULL,
      relationship_to_head VARCHAR(30) NOT NULL,
      current_status VARCHAR(30) NOT NULL DEFAULT 'Thường trú',
      status_start_date DATE NULL,
      status_end_date DATE NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_residents_name (full_name),
      CONSTRAINT fk_residents_household
        FOREIGN KEY (household_id) REFERENCES households(id)
        ON DELETE CASCADE
    )
  `);

  const [headReference] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.key_column_usage
     WHERE table_schema = DATABASE()
       AND table_name = 'households'
       AND constraint_name = 'fk_households_head'`,
  );
  if (headReference[0].n === 0) {
    await pool.query(`
      ALTER TABLE households
      ADD CONSTRAINT fk_households_head
      FOREIGN KEY (head_resident_id) REFERENCES residents(id)
      ON DELETE SET NULL
    `);
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS residency_events (
      id INT AUTO_INCREMENT PRIMARY KEY,
      resident_id INT NOT NULL,
      status VARCHAR(30) NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      recorded_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_residency_events_resident (resident_id, start_date, id),
      CONSTRAINT fk_residency_events_resident
        FOREIGN KEY (resident_id) REFERENCES residents(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_residency_events_user
        FOREIGN KEY (recorded_by) REFERENCES users(id)
        ON DELETE SET NULL
    )
  `);
  const [residentAccountFk] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.referential_constraints
     WHERE constraint_schema = DATABASE()
       AND constraint_name = 'fk_users_resident'`,
  );
  if (residentAccountFk[0].n === 0) {
    await pool.query(`
      ALTER TABLE users
      ADD CONSTRAINT fk_users_resident
      FOREIGN KEY (resident_id) REFERENCES residents(id)
      ON DELETE CASCADE
    `);
  }
  debug("migrated household and residency tables");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS fee_types (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(50) NOT NULL UNIQUE,
      name VARCHAR(120) NOT NULL,
      calculation_unit VARCHAR(30) NOT NULL DEFAULT 'PER_SQM',
      min_price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      max_price DECIMAL(12, 2) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    INSERT IGNORE INTO fee_types (code, name, calculation_unit, min_price, max_price)
    VALUES
      ('SERVICE_FEE', 'Phí dịch vụ chung cư', 'PER_SQM', 2500.00, 16500.00),
      ('MANAGEMENT_FEE', 'Phí quản lý chung cư', 'PER_SQM', 7000.00, NULL)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS fee_rate_configs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      fee_type_id INT NOT NULL,
      unit_price DECIMAL(12, 2) NOT NULL,
      effective_from DATE NOT NULL,
      updated_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_fee_rate_lookup (fee_type_id, effective_from, id),
      CONSTRAINT fk_fee_rate_type
        FOREIGN KEY (fee_type_id) REFERENCES fee_types(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_fee_rate_user
        FOREIGN KEY (updated_by) REFERENCES users(id)
        ON DELETE SET NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS billing_periods (
      id INT AUTO_INCREMENT PRIMARY KEY,
      period_code VARCHAR(7) NOT NULL UNIQUE,
      month TINYINT NOT NULL,
      year SMALLINT NOT NULL,
      status ENUM('OPEN', 'CLOSED') NOT NULL DEFAULT 'OPEN',
      generated_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_billing_period_user
        FOREIGN KEY (generated_by) REFERENCES users(id)
        ON DELETE SET NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS apartment_bills (
      id INT AUTO_INCREMENT PRIMARY KEY,
      billing_period_id INT NOT NULL,
      apartment_id INT NOT NULL,
      household_id INT NULL,
      area_snapshot DECIMAL(10, 2) NOT NULL,
      total_due DECIMAL(14, 2) NOT NULL,
      total_paid DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
      debt_amount DECIMAL(14, 2) NOT NULL,
      status ENUM('UNPAID', 'PARTIAL', 'PAID') NOT NULL DEFAULT 'UNPAID',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_bill_period_apartment (billing_period_id, apartment_id),
      CONSTRAINT fk_bill_period
        FOREIGN KEY (billing_period_id) REFERENCES billing_periods(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_bill_apartment
        FOREIGN KEY (apartment_id) REFERENCES apartments(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_bill_household
        FOREIGN KEY (household_id) REFERENCES households(id)
        ON DELETE SET NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS apartment_bill_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      apartment_bill_id INT NOT NULL,
      fee_type_id INT NOT NULL,
      unit_price DECIMAL(12, 2) NOT NULL,
      area_snapshot DECIMAL(10, 2) NOT NULL,
      amount DECIMAL(14, 2) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_bill_item_bill
        FOREIGN KEY (apartment_bill_id) REFERENCES apartment_bills(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_bill_item_type
        FOREIGN KEY (fee_type_id) REFERENCES fee_types(id)
        ON DELETE RESTRICT
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS fee_payments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      apartment_bill_id INT NOT NULL,
      apartment_id INT NOT NULL,
      amount DECIMAL(14, 2) NOT NULL,
      payment_method ENUM('CASH', 'BANK_TRANSFER') NOT NULL,
      payer_name VARCHAR(120) NOT NULL,
      recorded_by INT NULL,
      paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      note VARCHAR(255) NULL,
      INDEX idx_fee_payments_bill (apartment_bill_id, paid_at),
      INDEX idx_fee_payments_apartment (apartment_id, paid_at),
      CONSTRAINT fk_fee_payment_bill
        FOREIGN KEY (apartment_bill_id) REFERENCES apartment_bills(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_fee_payment_apartment
        FOREIGN KEY (apartment_id) REFERENCES apartments(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_fee_payment_user
        FOREIGN KEY (recorded_by) REFERENCES users(id)
        ON DELETE SET NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS payment_receipts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      receipt_number VARCHAR(50) NOT NULL UNIQUE,
      doc_type ENUM('NOTICE', 'RECEIPT') NOT NULL,
      apartment_bill_id INT NOT NULL,
      fee_payment_id INT NULL,
      issued_by INT NULL,
      issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_receipt_bill
        FOREIGN KEY (apartment_bill_id) REFERENCES apartment_bills(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_receipt_payment
        FOREIGN KEY (fee_payment_id) REFERENCES fee_payments(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_receipt_user
        FOREIGN KEY (issued_by) REFERENCES users(id)
        ON DELETE SET NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS voluntary_campaigns (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      fund_code VARCHAR(50) NOT NULL UNIQUE,
      description TEXT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      status ENUM('OPEN', 'CLOSED') NOT NULL DEFAULT 'OPEN',
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_campaign_user
        FOREIGN KEY (created_by) REFERENCES users(id)
        ON DELETE SET NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS voluntary_contributions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      campaign_id INT NOT NULL,
      apartment_id INT NOT NULL,
      household_id INT NULL,
      amount DECIMAL(14, 2) NOT NULL,
      payment_method ENUM('CASH', 'BANK_TRANSFER') NOT NULL DEFAULT 'CASH',
      contributor_name VARCHAR(120) NOT NULL,
      recorded_by INT NULL,
      contributed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      note VARCHAR(255) NULL,
      INDEX idx_contributions_campaign (campaign_id, contributed_at),
      INDEX idx_contributions_apartment (apartment_id, contributed_at),
      CONSTRAINT fk_contribution_campaign
        FOREIGN KEY (campaign_id) REFERENCES voluntary_campaigns(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_contribution_apartment
        FOREIGN KEY (apartment_id) REFERENCES apartments(id)
        ON DELETE CASCADE,
      CONSTRAINT fk_contribution_household
        FOREIGN KEY (household_id) REFERENCES households(id)
        ON DELETE SET NULL,
      CONSTRAINT fk_contribution_user
        FOREIGN KEY (recorded_by) REFERENCES users(id)
        ON DELETE SET NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      actor_id INT NULL,
      action VARCHAR(30) NOT NULL,
      entity_type VARCHAR(40) NOT NULL,
      entity_id INT NULL,
      old_values JSON NULL,
      new_values JSON NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_audit_entity_time (entity_type, created_at),
      CONSTRAINT fk_audit_actor
        FOREIGN KEY (actor_id) REFERENCES users(id)
        ON DELETE SET NULL
    )
  `);
  debug("migrated sprint 2 billing, voluntary, and audit tables");
}
