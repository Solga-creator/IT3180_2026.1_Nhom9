import {
  getContributions as fetchContributions,
  recordContribution as saveContribution,
} from "../../services/contributionService.js";

export async function getContributions(req, res) {
  const contributions = await fetchContributions(req.query.campaignId);
  return res.json({
    success: true,
    contributions,
  });
}

export async function recordContribution(req, res) {
  const contribution = await saveContribution(req.body, req.user.id);
  return res.status(201).json({
    success: true,
    contribution,
  });
}
