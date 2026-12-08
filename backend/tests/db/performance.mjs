import { performance } from "node:perf_hooks";
import { writeFile } from "node:fs/promises";
import crypto from "node:crypto";
import os from "node:os";
if (
  !process.env.TEST_DB_NAME?.endsWith("_s2_test") ||
  process.env.TEST_DB_HOST !== "127.0.0.1" ||
  !process.env.TEST_DB_PORT ||
  process.env.ALLOW_TEST_DB_RESET !== "yes"
)
  throw new Error(
    "Performance fixture requires explicit local *_s2_test database and ALLOW_TEST_DB_RESET=yes.",
  );
Object.assign(process.env, {
  DB_HOST: process.env.TEST_DB_HOST,
  DB_PORT: process.env.TEST_DB_PORT,
  DB_NAME: process.env.TEST_DB_NAME,
  DB_USER: process.env.TEST_DB_USER || "root",
  DB_PASSWORD: process.env.TEST_DB_PASSWORD || "",
  JWT_SECRET: crypto.randomBytes(32).toString("hex"),
});
const { pool, migrate } = await import("../../config/database.js");
const { updateFeeRates } = await import("../../services/feeRateService.js");
const { previewBills, generateBillingPeriod } =
  await import("../../services/billingService.js");
const { recordFeePayment } = await import("../../services/paymentService.js");
const { exportCollectionReport } =
  await import("../../services/reportService.js");
const { currentPeriod } = await import("../../helpers/financial.js");
const { signToken } = await import("../../middlewares/auth.js");
const { default: app } = await import("../../app.js");
const c = await pool.getConnection();
try {
  await migrate();
  await c.query("SET FOREIGN_KEY_CHECKS=0");
  for (const t of [
    "audit_logs",
    "voluntary_contributions",
    "voluntary_campaigns",
    "fee_payments",
    "apartment_bills",
    "fee_rate_configs",
    "residency_events",
    "users",
    "residents",
    "households",
    "apartments",
  ])
    await c.query(`TRUNCATE TABLE ${t}`);
} finally {
  await c.query("SET FOREIGN_KEY_CHECKS=1");
  c.release();
}
const actors = [
  { id: 1, role: "ADMIN" },
  { id: 2, role: "ACCOUNTANT" },
  { id: 3, role: "TREASURER" },
];
await pool.query(
  "INSERT INTO users(id,username,full_name,password_hash,role) VALUES ?",
  [
    actors.map((a) => [
      a.id,
      "perf" + a.id,
      "Performance " + a.id,
      "synthetic-unusable-hash",
      a.role,
    ]),
  ],
);
await pool.query("INSERT INTO apartments(id,room_number,area) VALUES ?", [
  Array.from({ length: 100 }, (_, i) => [
    i + 1,
    String(i + 50).padStart(3, "0"),
    60,
  ]),
]);
await pool.query("INSERT INTO households(id,apartment_id) VALUES ?", [
  Array.from({ length: 100 }, (_, i) => [i + 1, i + 1]),
]);
await pool.query(
  "INSERT INTO residents(id,household_id,full_name,birth_date,relationship_to_head) VALUES ?",
  [
    Array.from({ length: 400 }, (_, i) => [
      i + 1,
      Math.floor(i / 4) + 1,
      "Người thử " + (i + 1),
      "1990-01-01",
      i % 4 ? "Con" : "Chủ hộ",
    ]),
  ],
);
await pool.query("UPDATE households SET head_resident_id=(id-1)*4+1");
await updateFeeRates(
  {
    serviceUnitPrice: 6000,
    managementUnitPrice: 7500,
    effectiveFrom: "2000-01-01",
  },
  actors[1],
);
const [year, month] = currentPeriod().split("-").map(Number),
  bills = [],
  generation = [];
for (let i = 0; i < 6; i++) {
  const period = new Date(Date.UTC(year, month - 1 + i, 1))
      .toISOString()
      .slice(0, 7),
    preview = await previewBills({ period }, actors[1]),
    start = performance.now(),
    result = await generateBillingPeriod(
      { period, previewToken: preview.previewToken },
      actors[1],
    );
  generation.push(performance.now() - start);
  bills.push(...result.bills);
}
for (let i = 0; i < 960; i++) {
  await recordFeePayment(
    {
      billId: bills[i % bills.length].id,
      amount: 1000,
      paymentMethod: i % 2 ? "CASH" : "BANK_TRANSFER",
      payerName: "Dữ liệu nghiệm thu",
      idempotencyKey: crypto.randomUUID(),
    },
    actors[2],
  );
}
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const tokens = actors.map((a) =>
    signToken({ ...a, username: "perf" + a.id, token_version: 0 }),
  ),
  base = `http://127.0.0.1:${server.address().port}`,
  durations = [],
  reads = [],
  writes = [];
const request = async (index, measure) => {
  const isPayment = measure && index % 3 === 2,
    start = performance.now();
  const response = await fetch(
    base +
      (isPayment
        ? "/api/payments"
        : `/api/billing-periods/${currentPeriod()}/bills?page=${(index % 5) + 1}`),
    {
      method: isPayment ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + tokens[index % 3],
        "Content-Type": "application/json",
      },
      ...(isPayment
        ? {
            body: JSON.stringify({
              billId: bills[index % bills.length].id,
              amount: 1000,
              paymentMethod: "CASH",
              payerName: "Đo hiệu năng",
              idempotencyKey: crypto.randomUUID(),
            }),
          }
        : {}),
    },
  );
  await response.json();
  if (response.status !== (isPayment ? 201 : 200))
    throw new Error("Unexpected performance response " + response.status);
  if (measure) {
    const elapsed = performance.now() - start;
    durations.push(elapsed);
    (isPayment ? writes : reads).push(elapsed);
  }
};
try {
  for (let i = 0; i < 3; i++)
    await Promise.all([0, 1, 2].map((j) => request(i * 3 + j, false)));
  for (let i = 0; i < 40; i++)
    await Promise.all([0, 1, 2].map((j) => request(i * 3 + j, true)));
  const exportStart = performance.now(),
    xlsx = await exportCollectionReport({ period: currentPeriod() }, actors[1]),
    excelMs = performance.now() - exportStart;
  const [totals] = await pool.query(
      "SELECT COUNT(*) n,COALESCE(SUM(amount),0) paid FROM fee_payments",
    ),
    [counts] = await pool.query(
      "SELECT (SELECT COUNT(*) FROM apartments) apartments,(SELECT COUNT(*) FROM residents) residents,(SELECT COUNT(DISTINCT period_code) FROM apartment_bills) periods",
    );
  durations.sort((a, b) => a - b);
  const p95 = (list) =>
    [...list].sort((a, b) => a - b)[Math.ceil(list.length * 0.95) - 1];
  const result = {
    date: new Date().toISOString(),
    node: process.version,
    mysql: (await pool.query("SELECT VERSION() version"))[0][0].version,
    machine: {
      platform: os.platform(),
      arch: os.arch(),
      cpu: os.cpus()[0]?.model,
      logicalCpus: os.cpus().length,
      ramGiB: Math.round(os.totalmem() / 1024 ** 3),
    },
    network: `127.0.0.1; isolated MySQL port ${process.env.TEST_DB_PORT}`,
    fixture: {
      ...counts[0],
      payments: totals[0].n,
      totalPaid: Number(totals[0].paid),
    },
    sessions: 3,
    warmupRequests: 9,
    requests: durations.length,
    readRequests: reads.length,
    paymentRequests: writes.length,
    p95Ms: p95(durations),
    readP95Ms: p95(reads),
    paymentP95Ms: p95(writes),
    generationMs: generation,
    maxGenerationMs: Math.max(...generation),
    excelMs,
    excelBytes: xlsx.byteLength,
  };
  result.passed =
    result.p95Ms < 2000 && result.maxGenerationMs < 10000 && excelMs < 10000;
  if (process.env.TEST_EVIDENCE_PATH)
    await writeFile(
      process.env.TEST_EVIDENCE_PATH,
      JSON.stringify(result, null, 2),
    );
  console.log(JSON.stringify(result, null, 2));
  if (!result.passed) process.exitCode = 1;
} finally {
  await new Promise((r) => server.close(r));
  await pool.end();
}
