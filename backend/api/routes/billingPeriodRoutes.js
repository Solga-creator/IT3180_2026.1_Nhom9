import { Router } from "express";
import {
  generateBillingPeriod,
  getBillingPeriods,
  getPeriodBills,
} from "../handlers/billingHandlers.js";
import {
  requireAuth,
  requireRoles,
  requireStaff,
} from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireStaff);
router.get("/", getBillingPeriods);
router.post(
  "/generate",
  requireRoles(["ADMIN", "ACCOUNTANT"], "Chỉ quản trị viên hoặc kế toán được sinh bảng thu đầu tháng."),
  generateBillingPeriod,
);
router.get("/:period/bills", getPeriodBills);

export default router;
