import { Router } from "express";
import {
  getContributions,
  recordContribution,
} from "../handlers/contributionHandlers.js";
import {
  requireAuth,
  requireRoles,
  requireStaff,
} from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireStaff);
router.get("/", getContributions);
router.post(
  "/",
  requireRoles(["ADMIN", "TREASURER"], "Chỉ quản trị viên hoặc thủ quỹ được ghi nhận ủng hộ tự nguyện."),
  recordContribution,
);

export default router;
