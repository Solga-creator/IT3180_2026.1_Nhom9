import { migrateSprint2 } from "./sprint2Migration.js";
import mysql from "mysql2/promise";
import { debug } from "../helpers/debug.js";

export const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "bluemoon_se09",
  timezone: "Z",
  dateStrings: ["DATE"],
  waitForConnections: true,
  connectionLimit: 10,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  connectTimeout: 10000,
  ...(process.env.DB_SSL === "true"
    ? {
        ssl: {
          rejectUnauthorized:
            process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
          ...(process.env.DB_SSL_CA
            ? { ca: process.env.DB_SSL_CA.replace(/\\n/g, "\n") }
            : {}),
        },
      }
    : {}),
});

// TIMESTAMP storage and report month boundaries are UTC on every connection.
pool.on("connection", (connection) => {
  connection.query("SET time_zone = '+00:00'", (error) => {
    if (error) connection.destroy();
  });
});

export async function migrate() {
  const lockConn = await pool.getConnection();
  try {
    const [[lockRow]] = await lockConn.query(
      "SELECT GET_LOCK('bluemoon_migrate', 30) AS acquired",
    );
    if (!lockRow || Number(lockRow.acquired) !== 1) {
      throw new Error("Could not acquire database migration lock (bluemoon_migrate).");
    }
    await runMigrations();
  } finally {
    await lockConn.query("SELECT RELEASE_LOCK('bluemoon_migrate')").catch(() => {});
    lockConn.release();
  }
}

async function runMigrations() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(50) NOT NULL UNIQUE,
      full_name VARCHAR(120) NOT NULL,
      phone VARCHAR(30) NULL,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('ADMIN', 'ACCOUNTANT', 'TREASURER', 'BQT', 'RESIDENT') NOT NULL DEFAULT 'BQT',
      resident_id INT NULL,
      account_status ENUM('ACTIVE', 'PENDING') NOT NULL DEFAULT 'ACTIVE',
      failed_login_attempts INT NOT NULL DEFAULT 0,
      locked_until TIMESTAMP NULL,
      token_version INT NOT NULL DEFAULT 0,
      must_change_password TINYINT(1) NOT NULL DEFAULT 0,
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
    (!String(roleColumn[0].columnType).includes("RESIDENT") ||
      !String(roleColumn[0].columnType).includes("ACCOUNTANT") ||
      !String(roleColumn[0].columnType).includes("TREASURER"))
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
  const [statusColumn] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'users'
       AND column_name = 'account_status'`,
  );
  if (statusColumn[0].n === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN account_status ENUM('ACTIVE', 'PENDING') NOT NULL DEFAULT 'ACTIVE' AFTER resident_id",
    );
  }
  const [failedAttemptsColumn] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'users'
       AND column_name = 'failed_login_attempts'`,
  );
  if (failedAttemptsColumn[0].n === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN failed_login_attempts INT NOT NULL DEFAULT 0 AFTER account_status",
    );
  }
  const [lockedUntilColumn] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'users'
       AND column_name = 'locked_until'`,
  );
  if (lockedUntilColumn[0].n === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN locked_until TIMESTAMP NULL AFTER failed_login_attempts",
    );
  }
  const [tokenVersionColumn] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'users'
       AND column_name = 'token_version'`,
  );
  if (tokenVersionColumn[0].n === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 0 AFTER locked_until",
    );
  }
  const [mustChangePwColumn] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'users'
       AND column_name = 'must_change_password'`,
  );
  if (mustChangePwColumn[0].n === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0 AFTER token_version",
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
      apartment_id INT NOT NULL,
      head_resident_id INT NULL,
      status ENUM('ACTIVE', 'CLOSED') NOT NULL DEFAULT 'ACTIVE',
      active_apartment_id INT GENERATED ALWAYS AS (IF(status = 'ACTIVE', apartment_id, NULL)) VIRTUAL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_households_apartment (apartment_id),
      UNIQUE KEY uq_households_active_apartment (active_apartment_id),
      CONSTRAINT fk_households_apartment
        FOREIGN KEY (apartment_id) REFERENCES apartments(id)
        ON DELETE RESTRICT
    )
  `);
  const [householdFks] = await pool.query(
    `SELECT DISTINCT kcu.CONSTRAINT_NAME AS constraintName,
            rc.DELETE_RULE AS deleteRule
     FROM information_schema.key_column_usage kcu
     JOIN information_schema.referential_constraints rc
       ON rc.CONSTRAINT_SCHEMA = kcu.CONSTRAINT_SCHEMA
      AND rc.TABLE_NAME = kcu.TABLE_NAME
      AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
     WHERE kcu.TABLE_SCHEMA = DATABASE()
       AND kcu.TABLE_NAME = 'households'
       AND kcu.COLUMN_NAME = 'apartment_id'
       AND kcu.REFERENCED_TABLE_NAME = 'apartments'`,
  );
  let hasRestrictFk = false;
  for (const fk of householdFks) {
    if (fk.deleteRule === "RESTRICT") {
      hasRestrictFk = true;
    } else {
      await pool.query(
        `ALTER TABLE households DROP FOREIGN KEY \`${String(fk.constraintName).replace(/`/g, "``")}\``,
      );
    }
  }
  if (!hasRestrictFk) {
    await pool.query(`
      ALTER TABLE households
      ADD CONSTRAINT fk_households_apartment
      FOREIGN KEY (apartment_id) REFERENCES apartments(id)
      ON DELETE RESTRICT
    `);
  }
  const [householdStatusCol] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'households'
       AND column_name = 'status'`,
  );
  if (householdStatusCol[0].n === 0) {
    await pool.query(
      "ALTER TABLE households ADD COLUMN status ENUM('ACTIVE', 'CLOSED') NOT NULL DEFAULT 'ACTIVE' AFTER head_resident_id",
    );
  }
  const [householdActiveAptCol] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'households'
       AND column_name = 'active_apartment_id'`,
  );
  if (householdActiveAptCol[0].n === 0) {
    await pool.query(
      "ALTER TABLE households ADD COLUMN active_apartment_id INT GENERATED ALWAYS AS (IF(status = 'ACTIVE', apartment_id, NULL)) VIRTUAL AFTER status",
    );
  }
  const [householdAptNonUniqueIdx] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = 'households'
       AND index_name = 'idx_households_apartment'`,
  );
  if (householdAptNonUniqueIdx[0].n === 0) {
    await pool.query(
      "ALTER TABLE households ADD KEY idx_households_apartment (apartment_id)",
    );
  }
  const [legacyUniqueAptIdx] = await pool.query(
    `SELECT DISTINCT index_name AS indexName
     FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = 'households'
       AND column_name = 'apartment_id'
       AND non_unique = 0
       AND index_name != 'PRIMARY'`,
  );
  for (const row of legacyUniqueAptIdx) {
    await pool.query(`ALTER TABLE households DROP INDEX \`${row.indexName}\``);
  }
  const [householdActiveUniqueIdx] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = 'households'
       AND index_name = 'uq_households_active_apartment'`,
  );
  if (householdActiveUniqueIdx[0].n === 0) {
    await pool.query(
      "ALTER TABLE households ADD UNIQUE KEY uq_households_active_apartment (active_apartment_id)",
    );
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS residents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      household_id INT NOT NULL,
      full_name VARCHAR(120) NOT NULL,
      birth_date DATE NOT NULL,
      cccd VARCHAR(20) NULL,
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

  const [cccdColumn] = await pool.query(
    `SELECT COUNT(*) AS n
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'residents'
       AND column_name = 'cccd'`,
  );
  if (cccdColumn[0].n === 0) {
    await pool.query(
      "ALTER TABLE residents ADD COLUMN cccd VARCHAR(20) NULL AFTER birth_date",
    );
  }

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
      end_date DATE NULL,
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
  const [endDateCol] = await pool.query(
    `SELECT IS_NULLABLE AS isNullable
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'residency_events'
       AND column_name = 'end_date'`,
  );
  if (endDateCol[0] && endDateCol[0].isNullable === "NO") {
    await pool.query("ALTER TABLE residency_events MODIFY end_date DATE NULL");
  }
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

  await migrateSprint2(pool);
}
