import { pool } from "../config/database.js";
import { AppError } from "../helpers/AppError.js";
import { DOMAIN_EVENTS } from "../observers/auditLogObserver.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import { findApartmentById } from "../repositories/apartmentRepository.js";
import { findCampaignById } from "../repositories/campaignRepository.js";
import {
  createContribution,
  listContributions,
} from "../repositories/contributionRepository.js";
import { validateContributionInput } from "../validators/contributionValidation.js";

export async function getContributions(campaignIdInput = "") {
  let campaignId = null;
  if (String(campaignIdInput || "").trim()) {
    campaignId = Number(campaignIdInput);
    if (!Number.isInteger(campaignId) || campaignId <= 0) {
      throw new AppError(400, "Mã đợt đóng góp không hợp lệ.");
    }
  }
  return listContributions(campaignId);
}

export async function recordContribution(input, userId) {
  const error = validateContributionInput(input);
  if (error) {
    throw new AppError(400, error);
  }

  const campaignId = Number(input.campaignId);
  const apartmentId = Number(input.apartmentId);
  const amount = Math.round(Number(input.amount));
  const paymentMethod = String(input?.paymentMethod || "CASH").trim();
  const contributorName = String(input.contributorName).trim();
  const note = String(input?.note || "").trim();

  const campaign = await findCampaignById(campaignId);
  if (!campaign) {
    throw new AppError(404, "Không tìm thấy đợt đóng góp tự nguyện.");
  }
  if (campaign.status !== "OPEN") {
    throw new AppError(400, "Đợt đóng góp tự nguyện này đã đóng.");
  }

  const apartment = await findApartmentById(apartmentId);
  if (!apartment) {
    throw new AppError(404, "Không tìm thấy căn hộ.");
  }

  const [households] = await pool.query(
    `SELECT id
     FROM households
     WHERE apartment_id = ?`,
    [apartmentId],
  );
  const householdId = households[0]?.id || null;

  const contribution = await createContribution({
    campaignId,
    apartmentId,
    householdId,
    amount,
    paymentMethod,
    contributorName,
    recordedBy: userId,
    note,
  });

  await domainEventBus.publish(DOMAIN_EVENTS.CONTRIBUTION_CREATED, {
    actorId: userId,
    action: "PAYMENT",
    entityType: "CONTRIBUTION",
    entityId: contribution.id,
    newValues: {
      campaignId,
      fundCode: campaign.fundCode,
      apartmentId,
      roomNumber: apartment.roomNumber,
      amount,
      paymentMethod,
      contributorName,
    },
  });

  return contribution;
}
