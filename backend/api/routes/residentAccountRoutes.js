import { Router } from "express";
import {
  approveResidentAccount,
  getResidentAccountOptions,
  getResidentAccounts,
  issueResidentAccount,
  removeResidentAccount,
  resetResidentPassword,
} from "../handlers/residentAccountHandlers.js";
import {
  requireAuth,
  requireRoles,
} from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireRoles(["ADMIN", "BQT"]));
router.get("/candidates", getResidentAccountOptions);
router.get("/", getResidentAccounts);
router.post("/", issueResidentAccount);
router.patch("/:id/approve", approveResidentAccount);
router.post("/:id/reset-password", resetResidentPassword);
router.delete("/:id", removeResidentAccount);

export default router;
