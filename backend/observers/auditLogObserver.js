import { debug } from "../helpers/debug.js";
import { createAuditLog } from "../repositories/auditLogRepository.js";
import { domainEventBus } from "./domainEventBus.js";

export const DOMAIN_EVENTS = Object.freeze({
  RESIDENT_CREATED: "RESIDENT_CREATED",
  RESIDENCY_EVENT_CREATED: "RESIDENCY_EVENT_CREATED",
  FEE_RATE_UPDATED: "FEE_RATE_UPDATED",
  CAMPAIGN_CREATED: "CAMPAIGN_CREATED",
  BILLING_PERIOD_GENERATED: "BILLING_PERIOD_GENERATED",
  FEE_PAYMENT_CREATED: "FEE_PAYMENT_CREATED",
  CONTRIBUTION_CREATED: "CONTRIBUTION_CREATED",
  ACCOUNT_ROLE_UPDATED: "ACCOUNT_ROLE_UPDATED",
});

const EVENT_CONFIG = {
  [DOMAIN_EVENTS.RESIDENT_CREATED]: {
    action: "CREATE",
    entityType: "RESIDENT",
  },
  [DOMAIN_EVENTS.RESIDENCY_EVENT_CREATED]: {
    action: "UPDATE",
    entityType: "RESIDENCY_EVENT",
  },
  [DOMAIN_EVENTS.FEE_RATE_UPDATED]: {
    action: "UPDATE",
    entityType: "FEE_RATE",
  },
  [DOMAIN_EVENTS.CAMPAIGN_CREATED]: {
    action: "CREATE",
    entityType: "CAMPAIGN",
  },
  [DOMAIN_EVENTS.BILLING_PERIOD_GENERATED]: {
    action: "CREATE",
    entityType: "BILLING_PERIOD",
  },
  [DOMAIN_EVENTS.FEE_PAYMENT_CREATED]: {
    action: "PAYMENT",
    entityType: "FEE_PAYMENT",
  },
  [DOMAIN_EVENTS.CONTRIBUTION_CREATED]: {
    action: "PAYMENT",
    entityType: "CONTRIBUTION",
  },
  [DOMAIN_EVENTS.ACCOUNT_ROLE_UPDATED]: {
    action: "UPDATE",
    entityType: "ACCOUNT_ROLE",
  },
};

let registered = false;

export function registerAuditLogObserver() {
  if (registered) return;
  registered = true;

  for (const [eventName, config] of Object.entries(EVENT_CONFIG)) {
    domainEventBus.subscribe(eventName, async (payload) => {
      try {
        await createAuditLog({
          actorId: payload?.actorId ?? null,
          action: payload?.action || config.action,
          entityType: payload?.entityType || config.entityType,
          entityId: payload?.entityId ?? null,
          oldValues: payload?.oldValues ?? null,
          newValues: payload?.newValues ?? null,
        });
      } catch (error) {
        debug("auditLogObserver error", eventName, error.message);
      }
    });
  }
}
