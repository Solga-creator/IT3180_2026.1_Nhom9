import mysql from "mysql2/promise";
import bcrypt from "bcrypt";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { performance } from "node:perf_hooks";

const source = process.env.TEST_DB_NAME,
  target = process.env.TEST_RESTORE_DB_NAME;
if (
  process.env.TEST_DB_HOST !== "127.0.0.1" ||
  !process.env.TEST_DB_PORT ||
  process.env.ALLOW_TEST_DB_RESET !== "yes" ||
  !/^bluemoon_[a-z0-9_]+_s2_test$/.test(source || "") ||
  !/^bluemoon_[a-z0-9_]+_s2_test$/.test(target || "") ||
  source === target ||
  !process.env.TEST_BACKUP_PATH
)
  throw new Error(
    "Backup/restore requires explicit, distinct local bluemoon_*_s2_test databases, TEST_BACKUP_PATH and reset opt-in.",
  );
const options = {
  host: "127.0.0.1",
  port: Number(process.env.TEST_DB_PORT),
  user: process.env.TEST_DB_USER || "root",
  password: process.env.TEST_DB_PASSWORD || "",
};
const connection = await mysql.createConnection({
  ...options,
  database: source,
});
const syntheticPassword = crypto.randomBytes(24).toString("base64url");
const args = [
  "--no-defaults",
  "--host=127.0.0.1",
  "--port=" + options.port,
  "--user=" + options.user,
];
const bin = (name) =>
  process.env.TEST_MYSQL_BIN
    ? join(
        process.env.TEST_MYSQL_BIN,
        name + (process.platform === "win32" ? ".exe" : ""),
      )
    : name;
const env = { ...process.env, MYSQL_PWD: options.password };
async function snapshot(c) {
  const tables = [
    "users",
    "apartments",
    "households",
    "residents",
    "residency_events",
    "fee_rate_configs",
    "apartment_bills",
    "fee_payments",
    "voluntary_campaigns",
    "voluntary_contributions",
    "audit_logs",
  ];
  const counts = {};
  for (const t of tables)
    counts[t] = (await c.query(`SELECT COUNT(*) n FROM ${t}`))[0][0].n;
  const [[bill]] = await c.query(
    "SELECT SUM(total_due) due,SUM(total_paid) paid,SUM(debt_amount) debt FROM apartment_bills WHERE lifecycle_status='ISSUED'",
  );
  const [roles] = await c.query(
    "SELECT role,COUNT(*) n FROM users GROUP BY role ORDER BY role",
  );
  return {
    counts,
    financialTotals: Object.fromEntries(
      Object.entries(bill).map(([k, v]) => [k, Number(v)]),
    ),
    roles,
  };
}
try {
  // Only the known synthetic performance fixture may have login credentials prepared.
  const [users] = await connection.query(
    "SELECT id,username,role FROM users ORDER BY id",
  );
  if (users.length !== 3 || users.some((u) => u.username !== "perf" + u.id))
    throw new Error(
      "Expected synthetic perf1/perf2/perf3 fixture; refusing to alter credentials.",
    );
  await connection.query("UPDATE users SET password_hash=?", [
    await bcrypt.hash(syntheticPassword, 10),
  ]);
  const before = await snapshot(connection);
  execFileSync(
    bin("mysqldump"),
    [
      ...args,
      "--single-transaction",
      "--skip-lock-tables",
      "--no-tablespaces",
      "--set-gtid-purged=OFF",
      "--result-file=" + process.env.TEST_BACKUP_PATH,
      source,
    ],
    { env, stdio: ["ignore", "pipe", "pipe"] },
  );
  await connection.query(
    `CREATE DATABASE IF NOT EXISTS ${target} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  const start = performance.now();
  execFileSync(bin("mysql"), [...args, "--database=" + target], {
    env,
    input: await readFile(process.env.TEST_BACKUP_PATH),
    maxBuffer: 8 * 1024 * 1024,
  });
  const restoreMs = performance.now() - start,
    restored = await mysql.createConnection({ ...options, database: target });
  let after;
  try {
    after = await snapshot(restored);
  } finally {
    await restored.end();
  }
  if (JSON.stringify(before) !== JSON.stringify(after))
    throw new Error("Restored counts, roles or money totals differ.");
  Object.assign(process.env, {
    DB_HOST: "127.0.0.1",
    DB_PORT: String(options.port),
    DB_USER: options.user,
    DB_PASSWORD: options.password,
    DB_NAME: target,
    JWT_SECRET: crypto.randomBytes(32).toString("hex"),
  });
  const { login } = await import("../../services/authService.js"),
    { pool } = await import("../../config/database.js");
  const loginRoles = [];
  try {
    for (const u of users) {
      const result = await login(u.username, syntheticPassword);
      if (result.user.role !== u.role)
        throw new Error("Restored login role differs.");
      loginRoles.push(result.user.role);
    }
  } finally {
    await pool.end();
  }
  const result = {
    date: new Date().toISOString(),
    source,
    target,
    restoreMs,
    before,
    after,
    restoredLoginRoles: loginRoles,
    passed: true,
  };
  if (process.env.TEST_EVIDENCE_PATH)
    await writeFile(
      process.env.TEST_EVIDENCE_PATH,
      JSON.stringify(result, null, 2),
    );
  console.log(JSON.stringify(result, null, 2));
} finally {
  await connection.end();
}
