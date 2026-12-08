import test from "node:test";
import assert from "node:assert/strict";
import { feeCalculationContext } from "../strategies/feeCalculationStrategy.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import {
  ASSIGNABLE_STAFF_ROLES,
  validateAccountRole,
} from "../validators/accountValidation.js";
import { getBusinessDate } from "../../shared/businessDate.mjs";
test("fee strategies preserve legal bounds and round each item to whole VND", () => {
  for (const p of [2500, 16500])
    assert.doesNotThrow(() =>
      feeCalculationContext.SERVICE_FEE.validateRate(p),
    );
  for (const p of [2499, 16501])
    assert.throws(() => feeCalculationContext.SERVICE_FEE.validateRate(p));
  assert.doesNotThrow(() =>
    feeCalculationContext.MANAGEMENT_FEE.validateRate(7000),
  );
  assert.throws(() => feeCalculationContext.MANAGEMENT_FEE.validateRate(6999));
  assert.equal(
    feeCalculationContext.calculateFee("SERVICE_FEE", 60, 6000),
    360000,
  );
});
test("staff role allowlist does not promote a RESIDENT", () => {
  assert.equal(ASSIGNABLE_STAFF_ROLES.length, 4);
  for (const role of ASSIGNABLE_STAFF_ROLES)
    assert.equal(validateAccountRole(role), null);
  assert.ok(validateAccountRole("RESIDENT"));
});
test("business clock crosses midnight at Vietnam time", () => {
  assert.equal(getBusinessDate(new Date("2026-12-31T16:59:59Z")), "2026-12-31");
  assert.equal(getBusinessDate(new Date("2026-12-31T17:00:00Z")), "2027-01-01");
});
test("domain events are notifications; subscriber can unsubscribe", async () => {
  const values = [],
    unsubscribe = domainEventBus.subscribe("S2_TEST", (data) =>
      values.push(data),
    );
  await domainEventBus.publish("S2_TEST", 1);
  unsubscribe();
  await domainEventBus.publish("S2_TEST", 2);
  assert.deepEqual(values, [1]);
});
