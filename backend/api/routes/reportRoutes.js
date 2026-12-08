import { Router } from "express";
import {
  exportCollectionReport,
  getCollectionSummary,
} from "../handlers/reportHandlers.js";
import {
  requireAuth,
  requireRoles,
  requireStaff,
} from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireStaff);
router.get(
  "/collections/export",
  requireRoles(["ADMIN", "ACCOUNTANT"], "Chỉ quản trị viên hoặc kế toán được xuất báo cáo thu phí."),
  exportCollectionReport,
);
router.get("/collections", getCollectionSummary);

export default router;
