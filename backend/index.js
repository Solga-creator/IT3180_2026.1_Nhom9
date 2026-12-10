import "dotenv/config";
import app from "./app.js";
import { migrate, pool } from "./config/database.js";
import { assertJwtConfigured } from "./middlewares/auth.js";

assertJwtConfigured();
const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || "0.0.0.0";
await migrate();

const server = app.listen(port, host, () => {
  console.info(`BlueMoon SE09 API http://${host}:${port}`);
});
server.on("error", (err) => {
  console.error("listen failed", err.message);
  process.exit(1);
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    try {
      await pool.end();
    } catch (err) {
      console.error("pool.end failed", err.message);
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
