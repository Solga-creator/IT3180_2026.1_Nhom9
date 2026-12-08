import { Router } from "express";
import { getAuditLogs } from "../handlers/auditLogHandlers.js";
import { requireAdmin, requireAuth } from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireAdmin);
router.get("/", getAuditLogs);

export default router;
