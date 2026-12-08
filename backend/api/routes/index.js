import { Router } from "express";
import accountRoutes from "./accountRoutes.js";
import apartmentRoutes from "./apartmentRoutes.js";
import auditLogRoutes from "./auditLogRoutes.js";
import authRoutes from "./authRoutes.js";
import billingPeriodRoutes from "./billingPeriodRoutes.js";
import billRoutes from "./billRoutes.js";
import campaignRoutes from "./campaignRoutes.js";
import contributionRoutes from "./contributionRoutes.js";
import feeRoutes from "./feeRoutes.js";
import paymentRoutes from "./paymentRoutes.js";
import reportRoutes from "./reportRoutes.js";
import residentAccountRoutes from "./residentAccountRoutes.js";
import residentRoutes from "./residentRoutes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/accounts", accountRoutes);
router.use("/apartments", apartmentRoutes);
router.use("/resident-accounts", residentAccountRoutes);
router.use("/residents", residentRoutes);
router.use("/fees", feeRoutes);
router.use("/campaigns", campaignRoutes);
router.use("/billing-periods", billingPeriodRoutes);
router.use("/bills", billRoutes);
router.use("/payments", paymentRoutes);
router.use("/contributions", contributionRoutes);
router.use("/reports", reportRoutes);
router.use("/audit-logs", auditLogRoutes);

export default router;
