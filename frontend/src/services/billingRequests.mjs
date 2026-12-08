export function buildQuery(input = {}) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(input))
    if (value !== undefined && value !== null && value !== "")
      q.set(key, String(value));
  return q.toString();
}
export function pendingKey(actorId, kind) {
  return `bluemoon.pending.${actorId}.${kind}`;
}
export function readIntent(storage, key) {
  try {
    return JSON.parse(storage.getItem(key)) || null;
  } catch {
    return null;
  }
}
export function createIntent(payload, randomUUID = () => crypto.randomUUID()) {
  return { payload: { ...payload, idempotencyKey: randomUUID() } };
}
export function integerAmount(value) {
  if (
    !/^\d+$/.test(String(value)) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) <= 0 ||
    Number(value) > 99999999999999
  )
    throw new Error("Nhập số nguyên đồng lớn hơn 0.");
  return Number(value);
}
export function paymentAllocation(bill, amount) {
  const service = Math.min(
    amount,
    Math.max(0, bill.serviceFee - bill.servicePaid),
  );
  return { service, management: amount - service };
}
