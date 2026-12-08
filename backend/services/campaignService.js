import { AppError } from "../helpers/AppError.js";
import { DOMAIN_EVENTS } from "../observers/auditLogObserver.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import {
  createCampaign as insertCampaign,
  findCampaignByFundCode,
  findCampaignById,
  listCampaigns,
  updateCampaignStatus,
} from "../repositories/campaignRepository.js";
import {
  validateCampaignInput,
  validateCampaignStatus,
} from "../validators/campaignValidation.js";

export async function getCampaigns() {
  return listCampaigns();
}

export async function createCampaign(input, userId) {
  const error = validateCampaignInput(input);
  if (error) {
    throw new AppError(400, error);
  }

  const name = String(input.name).trim();
  const fundCode = String(input.fundCode).trim().toUpperCase();
  const description = String(input?.description || "").trim();
  const startDate = String(input.startDate).trim();
  const endDate = String(input.endDate).trim();

  if (await findCampaignByFundCode(fundCode)) {
    throw new AppError(409, `Mã quỹ "${fundCode}" đã tồn tại.`);
  }

  const campaign = await insertCampaign({
    name,
    fundCode,
    description,
    startDate,
    endDate,
    createdBy: userId,
  });

  await domainEventBus.publish(DOMAIN_EVENTS.CAMPAIGN_CREATED, {
    actorId: userId,
    action: "CREATE",
    entityType: "CAMPAIGN",
    entityId: campaign.id,
    newValues: {
      name: campaign.name,
      fundCode: campaign.fundCode,
      startDate: campaign.startDate,
      endDate: campaign.endDate,
    },
  });

  return campaign;
}

export async function changeCampaignStatus(idInput, statusInput, userId) {
  const id = Number(idInput);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "Đợt đóng góp không hợp lệ.");
  }
  const status = String(statusInput || "").trim();
  const error = validateCampaignStatus(status);
  if (error) {
    throw new AppError(400, error);
  }

  const existing = await findCampaignById(id);
  if (!existing) {
    throw new AppError(404, "Không tìm thấy đợt đóng góp tự nguyện.");
  }

  const updated = await updateCampaignStatus(id, status);

  await domainEventBus.publish(DOMAIN_EVENTS.CAMPAIGN_CREATED, {
    actorId: userId,
    action: "UPDATE",
    entityType: "CAMPAIGN",
    entityId: id,
    oldValues: { status: existing.status },
    newValues: { status: updated.status },
  });

  return updated;
}
