import { DOMAIN_EVENTS, registerAuditLogObserver } from "./auditLogObserver.js";
import { registerBillDebtStatusObserver } from "./billDebtStatusObserver.js";

export { DOMAIN_EVENTS };

export function registerDomainObservers() {
  registerBillDebtStatusObserver();
  registerAuditLogObserver();
}
