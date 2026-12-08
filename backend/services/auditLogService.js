import { AppError } from "../helpers/AppError.js";
import { listAuditLogs } from "../repositories/auditLogRepository.js";

const VALID_ENTITIES = new Set([
  "RESIDENT",
  "RESIDENCY_EVENT",
  "FEE_RATE",
  "CAMPAIGN",
  "BILLING_PERIOD",
  "FEE_PAYMENT",
  "CONTRIBUTION",
  "ACCOUNT_ROLE",
]);

const VALID_ACTIONS = new Set(["CREATE", "UPDATE", "DELETE", "PAYMENT"]);

export async function getAuditLogs(query = {}) {
  const entity = String(query?.entity || "").trim().toUpperCase();
  const action = String(query?.action || "").trim().toUpperCase();
  const limit = query?.limit === undefined ? 100 : Number(query.limit);

  if (entity && !VALID_ENTITIES.has(entity)) {
    throw new AppError(400, "Loại đối tượng nhật ký không hợp lệ.");
  }
  if (action && !VALID_ACTIONS.has(action)) {
    throw new AppError(400, "Loại hành động nhật ký không hợp lệ.");
  }

  return listAuditLogs({
    entity,
    action,
    limit,
  });
}
