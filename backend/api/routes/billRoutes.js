import { Router } from "express";
import { getBillNotice, getUnpaidBills } from "../handlers/billingHandlers.js";
import { requireAuth, requireStaff } from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireStaff);
router.get("/unpaid", getUnpaidBills);
router.get("/:billId/notice", getBillNotice);

export default router;
