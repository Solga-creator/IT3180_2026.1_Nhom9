import { Router } from "express";
import { recordPayment } from "../handlers/paymentHandlers.js";
import { requireAuth, requireRoles } from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth);
router.post(
  "/",
  requireRoles(["ADMIN", "TREASURER"], "Chỉ quản trị viên hoặc thủ quỹ được ghi nhận thu tiền."),
  recordPayment,
);

export default router;
