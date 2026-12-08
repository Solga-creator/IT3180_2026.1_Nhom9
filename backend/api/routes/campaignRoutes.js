import { Router } from "express";
import {
  createCampaign,
  getCampaignContributions,
  getCampaigns,
  updateCampaignStatus,
} from "../handlers/campaignHandlers.js";
import { requireAuth, requireStaff } from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireStaff);
router.get("/", getCampaigns);
router.post("/", createCampaign);
router.patch("/:id/status", updateCampaignStatus);
router.get("/:id/contributions", getCampaignContributions);

export default router;
