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

export function defaultIntentStorage(stores) {
  const local =
    stores && "local" in stores ? stores.local : safeStorage("localStorage");
  const session =
    stores && "session" in stores
      ? stores.session
      : safeStorage("sessionStorage");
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
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.payload ||
      typeof parsed.payload !== "object" ||
      typeof parsed.payload.idempotencyKey !== "string" ||
      !parsed.payload.idempotencyKey.trim()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveIntent(storage, key, intent) {
  const expectedKey = intent?.payload?.idempotencyKey;
  if (!storage || !key || typeof expectedKey !== "string" || !expectedKey.trim())
    return false;
  try {
    storage.setItem(key, JSON.stringify(intent));
  } catch {
    return false;
  }
  const persisted = readIntent(storage, key);
  return persisted?.payload?.idempotencyKey === expectedKey;
}

export function clearIntent(storage, key) {
  if (!storage || !key) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage remove errors
  }
}

function generateUuidV4() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createIntent(payload, randomUUID = generateUuidV4) {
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

export function resolveBillingFocus({
  focusId,
  heatBills = [],
  pageItems = [],
  heatCells = [],
  filteredCells = null,
  hasFilter = false,
} = {}) {
  const activeCells = hasFilter ? filteredCells || [] : heatCells;
  const explicitCell =
    focusId !== null && focusId !== undefined
      ? activeCells.find((c) => c.id === focusId) || null
      : null;

  if (explicitCell) {
    return { focusBill: explicitCell.bill || null, focusCell: explicitCell };
  }

  let focusBill = null;
  if (focusId !== null && focusId !== undefined) {
    focusBill = hasFilter
      ? pageItems.find((b) => b.id === focusId) || null
      : heatBills.find((b) => b.id === focusId) ||
        pageItems.find((b) => b.id === focusId) ||
        null;
  }

  if (!focusBill) {
    if (hasFilter) {
      focusBill = pageItems[0] || null;
    } else {
      focusBill =
        heatBills.find((b) => b.status !== "PAID") || heatBills[0] || null;
    }
  }

  const focusCell =
    (explicitCell &&
    focusBill &&
    explicitCell.bill &&
    explicitCell.bill.id === focusBill.id
      ? explicitCell
      : null) ||
    (focusBill
      ? heatCells.find(
          (c) =>
            String(c.roomNumber).toUpperCase() ===
            String(focusBill.roomNumberSnapshot).toUpperCase(),
        )
      : null) ||
    (hasFilter ? null : heatCells.find((c) => c.status !== "PAID") || heatCells[0] || null);

  return { focusBill, focusCell };
}

export function resolveFeeRateDraft({
  currentRate = null,
  draftService = null,
  draftMgmt = null,
} = {}) {
  const activeService = Number(currentRate?.serviceUnitPrice ?? 6000);
  const activeMgmt = Number(currentRate?.managementUnitPrice ?? 7500);
  const serviceInput = draftService ?? String(activeService);
  const mgmtInput = draftMgmt ?? String(activeMgmt);
  return {
    activeService,
    activeMgmt,
    serviceInput,
    mgmtInput,
    previewService: Number(serviceInput) || 0,
    previewMgmt: Number(mgmtInput) || 0,
    isSimulating: draftService !== null || draftMgmt !== null,
  };
}

export function extractFeeRateDiffs(log) {
  if (log?.entityType !== "FEE_RATE" || !log.beforeData || !log.afterData) {
    return [];
  }
  const fields = [
    { key: "serviceUnitPrice", label: "Phí dịch vụ" },
    { key: "managementUnitPrice", label: "Phí quản lý" },
  ];
  const diffs = [];
  for (const { key, label } of fields) {
    const rawBefore = log.beforeData[key];
    const rawAfter = log.afterData[key];
    if (rawBefore == null || rawAfter == null) continue;
    const before = Number(rawBefore);
    const after = Number(rawAfter);
    if (!Number.isFinite(before) || !Number.isFinite(after) || before === after) {
      continue;
    }
    diffs.push({ key, label, before, after, delta: after - before });
  }
  return diffs;
}
