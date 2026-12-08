import {
  changeCampaignStatus,
  createCampaign as insertCampaign,
  getCampaigns as fetchCampaigns,
} from "../../services/campaignService.js";
import { getContributions as fetchContributions } from "../../services/contributionService.js";

export async function getCampaigns(_req, res) {
  const campaigns = await fetchCampaigns();
  return res.json({
    success: true,
    campaigns,
  });
}

export async function createCampaign(req, res) {
  const campaign = await insertCampaign(req.body, req.user.id);
  return res.status(201).json({
    success: true,
    campaign,
  });
}

export async function updateCampaignStatus(req, res) {
  const campaign = await changeCampaignStatus(
    req.params.id,
    req.body?.status,
    req.user.id,
  );
  return res.json({
    success: true,
    campaign,
  });
}

export async function getCampaignContributions(req, res) {
  const contributions = await fetchContributions(req.params.id);
  return res.json({
    success: true,
    contributions,
  });
}
