const areaFmt = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 2,
});

export function formatAreaNum(val) {
  const n = Number(val);
  return Number.isFinite(n) ? areaFmt.format(n) : "0";
}

export function parseFloorInfo(roomNumber) {
  const raw = String(roomNumber || "").trim().toUpperCase();
  if (!raw) {
    return { key: "G", order: 0, label: "Tầng G", short: "TG" };
  }
  const alphaMatch = raw.match(/^([A-Z]+)(\d*)$/);
  if (alphaMatch && alphaMatch[1] === "G") {
    return { key: "0", order: 0, label: "Tầng G", short: "TG" };
  }
  const alnumFloor = raw.match(/^(\d{1,2}[A-Z])\d{2}$/);
  if (alnumFloor) {
    const fl = alnumFloor[1];
    const num = parseInt(fl, 10) || 1;
    return {
      key: fl,
      order: num + 0.1,
      label: `Tầng ${fl}`,
      short: `T${fl}`,
    };
  }
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 3) {
    const floorPart = digits.slice(0, digits.length - 2);
    const floorNum = parseInt(floorPart, 10);
    if (!Number.isFinite(floorNum) || floorNum === 0) {
      return { key: "0", order: 0, label: "Tầng G", short: "TG" };
    }
    return {
      key: String(floorNum),
      order: floorNum,
      label: `Tầng ${floorNum}`,
      short: `T${floorNum}`,
    };
  }
  const fallbackNum = parseInt(digits, 10);
  if (Number.isFinite(fallbackNum) && fallbackNum > 0) {
    const f = Math.max(1, Math.floor(fallbackNum / 10));
    return { key: String(f), order: f, label: `Tầng ${f}`, short: `T${f}` };
  }
  return { key: "0", order: 0, label: "Tầng G", short: "TG" };
}

export function groupApartmentsByFloor(apartments = []) {
  const map = new Map();
  for (const apt of apartments) {
    const info = parseFloorInfo(apt.roomNumber);
    if (!map.has(info.key)) {
      map.set(info.key, { ...info, apartments: [], totalArea: 0 });
    }
    const bucket = map.get(info.key);
    bucket.apartments.push(apt);
    bucket.totalArea += Number(apt.area) || 0;
  }
  const floors = Array.from(map.values());
  for (const f of floors) {
    f.apartments.sort((a, b) =>
      String(a.roomNumber).localeCompare(String(b.roomNumber), "vi", {
        numeric: true,
      }),
    );
  }
  return floors.sort((a, b) => b.order - a.order);
}

const MAX_FILLED_FLOORS = 40;

/**
 * Elevation rows from the top floor down to floor 1. Floors without any
 * declared apartment are kept (marked `empty`) so the tower keeps its real
 * height instead of collapsing to only the floors that have data.
 */
export function buildElevationFloors(apartments = []) {
  const floors = groupApartmentsByFloor(apartments);
  const numericTop = Math.max(0, ...floors.map((f) => Math.floor(f.order)));
  if (numericTop === 0 || numericTop > MAX_FILLED_FLOORS) return floors;
  const byKey = new Map(floors.map((f) => [f.key, f]));
  const rows = [];
  for (let n = numericTop; n >= 1; n -= 1) {
    for (const f of floors) {
      if (f.order > n && f.order < n + 1) rows.push(f);
    }
    rows.push(
      byKey.get(String(n)) || {
        key: String(n),
        order: n,
        label: `Tầng ${n}`,
        short: `T${n}`,
        apartments: [],
        totalArea: 0,
        empty: true,
      },
    );
  }
  const ground = byKey.get("0") || byKey.get("G");
  if (ground) rows.push(ground);
  return rows;
}

export function getUnitTier(area) {
  const n = Number(area) || 0;
  if (n >= 85) return { label: "Căn góc 3PN", rooms: 3, tone: "positive" };
  if (n >= 65) return { label: "Căn chuẩn 2PN", rooms: 2, tone: "info" };
  return { label: "Căn Studio / 1PN", rooms: 1, tone: "neutral" };
}

export const UNIT_TONES = {
  occupied: { label: "Đang ở", color: "#10b981" },
  temp: { label: "Tạm trú / Tạm vắng", color: "#f59e0b" },
  vacant: { label: "Trống", color: "#cbd5e1" },
};
