import express from "express";
import cors from "cors";
import apiRoutes from "./api/routes/index.js";
import { debug } from "./helpers/debug.js";

const app = express();
app.disable("x-powered-by");
const defaultTrustHops = process.env.RENDER === "true" ? "2" : "1";
const rawTrustHops = Number.parseInt(
  process.env.TRUST_PROXY_HOPS || defaultTrustHops,
  10,
);
const trustProxyHops =
  Number.isInteger(rawTrustHops) && rawTrustHops >= 0 && rawTrustHops <= 5
    ? rawTrustHops
    : 1;
app.set("trust proxy", trustProxyHops);

const extraOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);
const prodOrigins = [
  "https://bluemoon-pied.vercel.app",
  "https://it-3180-2026-1-nhom9.vercel.app",
];
const defaultOrigins =
  process.env.NODE_ENV === "production"
    ? prodOrigins
    : ["http://localhost:5174", "http://127.0.0.1:5174", ...prodOrigins];
const allowedOrigins = [...new Set([...defaultOrigins, ...extraOrigins])];

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  return res.json({
    ok: true,
  });
});
app.use("/api", apiRoutes);

app.use((err, _req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  debug("unhandled", err.message);
  const isMalformedJson = err.type === "entity.parse.failed";
  const status = isMalformedJson
    ? 400
    : err.code === "ER_ROW_IS_REFERENCED_2" || err.code === "ER_DUP_ENTRY"
      ? 409
      : err.statusCode || 500;
  const message = isMalformedJson
    ? "Dữ liệu JSON gửi lên không hợp lệ."
    : err.code === "ER_ROW_IS_REFERENCED_2"
      ? "Dữ liệu đã được chứng từ tham chiếu; không thể xóa."
      : err.code === "ER_DUP_ENTRY"
        ? "Dữ liệu bị trùng lặp với bản ghi hiện có."
        : err.statusCode
          ? err.message
          : "Lỗi máy chủ.";
  return res.status(status).json({
    success: false,
    message,
  });
});

export default app;
