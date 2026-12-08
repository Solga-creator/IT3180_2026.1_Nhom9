import express from "express";
import cors from "cors";
import apiRoutes from "./api/routes/index.js";
import { debug } from "./helpers/debug.js";

const app = express();
const extraOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);
const allowedOrigins = [
  "http://localhost:5174",
  "http://127.0.0.1:5174",
  "https://bluemoon-pied.vercel.app",
  ...extraOrigins,
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);
app.use(express.json());

app.get("/api/health", (_req, res) => {
  return res.json({
    ok: true,
  });
});
app.use("/api", apiRoutes);

app.use((err, _req, res, _next) => {
  debug("unhandled", err.message);
  const status =
    err.code === "ER_ROW_IS_REFERENCED_2" || err.code === "ER_DUP_ENTRY"
      ? 409
      : err.statusCode || 500;
  const message =
    err.code === "ER_ROW_IS_REFERENCED_2"
      ? "Dữ liệu đã được chứng từ tham chiếu; không thể xóa."
      : err.code === "ER_DUP_ENTRY"
        ? "Dữ liệu bị trùng lặp với bản ghi hiện có."
        : err.statusCode
          ? err.message
          : "Lỗi máy chủ.";
  res.status(status).json({
    success: false,
    message,
  });
});

export default app;
