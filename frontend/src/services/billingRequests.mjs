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

export function shouldClearPendingIntent(status) {
  return [400, 404, 422].includes(Number(status));
}

function safeStorage(name) {
  try {
    const store = globalThis?.[name];
    if (store && typeof store.getItem === "function") return store;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function defaultIntentStorage() {
  const local = safeStorage("localStorage");
  const session = safeStorage("sessionStorage");
  return {
    getItem(key) {
      try {
        const fromLocal = local?.getItem(key);
        if (fromLocal !== null && fromLocal !== undefined) return fromLocal;
      } catch {
        // Fall back to sessionStorage
      }
      try {
        const fromSession = session?.getItem(key);
        return fromSession ?? null;
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        local?.setItem(key, value);
      } catch {
        // Ignore storage write errors
      }
      try {
        session?.setItem(key, value);
      } catch {
        // Ignore storage write errors
      }
    },
    removeItem(key) {
      try {
        local?.removeItem(key);
      } catch {
        // Ignore storage remove errors
      }
      try {
        session?.removeItem(key);
      } catch {
        // Ignore storage remove errors
      }
    },
  };
}

export function readIntent(storage, key) {
  if (!storage || !key) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveIntent(storage, key, intent) {
  if (!storage || !key) return;
  try {
    storage.setItem(key, JSON.stringify(intent));
  } catch {
    // Ignore storage write errors
  }
}

export function clearIntent(storage, key) {
  if (!storage || !key) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage remove errors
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
