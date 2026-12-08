import test from "node:test";
import assert from "node:assert/strict";
import {
  buildQuery,
  createIntent,
  readIntent,
  pendingKey,
  integerAmount,
  paymentAllocation,
} from "../src/services/billingRequests.mjs";
test("billing query keeps apartment/period/status/page aligned and skips empty filters", () => {
  assert.equal(
    buildQuery({
      period: "2026-12",
      apartmentId: 50,
      status: "PARTIAL",
      page: 2,
      search: "",
    }),
    "period=2026-12&apartmentId=50&status=PARTIAL&page=2",
  );
});
test("pending payment survives reload with same key and exact payload, scoped to actor", () => {
  const storage = new Map(),
    adapter = { getItem: (k) => storage.get(k) };
  const request = createIntent(
    { billId: 5, amount: 500000, paymentMethod: "CASH", payerName: "Test" },
    () => "fixed-request",
  );
  storage.set(pendingKey(1, "payment"), JSON.stringify(request));
  assert.deepEqual(readIntent(adapter, pendingKey(1, "payment")), request);
  assert.equal(readIntent(adapter, pendingKey(2, "payment")), null);
});
test("money input cannot silently round, and service-first allocation matches contract", () => {
  for (const v of ["0", "0.1", "1.5", "-1", "1e3", ""])
    assert.throws(() => integerAmount(v));
  assert.equal(integerAmount("500000"), 500000);
  assert.deepEqual(
    paymentAllocation({ serviceFee: 360000, servicePaid: 0 }, 500000),
    { service: 360000, management: 140000 },
  );
  assert.deepEqual(
    paymentAllocation({ serviceFee: 360000, servicePaid: 360000 }, 310000),
    { service: 0, management: 310000 },
  );
});
