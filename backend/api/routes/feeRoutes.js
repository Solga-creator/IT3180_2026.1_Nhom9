import { Router } from "express";
import { getFeeRates, updateFeeRates } from "../handlers/feeRateHandlers.js";
import {
  requireAuth,
  requireRoles,
  requireStaff,
} from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireStaff);
router.get("/rates", getFeeRates);
router.put(
  "/rates",
  requireRoles(["ADMIN", "ACCOUNTANT"], "Chỉ quản trị viên hoặc kế toán được chốt đơn giá phí."),
  updateFeeRates,
);

export default router;
