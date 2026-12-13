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

export function UnitLegend({ tones = ["occupied", "temp", "vacant"] }) {
  return (
    <div className="unit-legend">
      {tones.map((tone) => (
        <span key={tone}>
          <i style={{ background: UNIT_TONES[tone].color }} />
          {UNIT_TONES[tone].label}
        </span>
      ))}
    </div>
  );
}

/**
 * Front elevation of the tower (mockup 02): one glass band per floor with a
 * dot per unit. Clicking a band selects that floor.
 */
export function BuildingElevation({
  floors,
  selectedKey,
  onSelect,
  getUnitTone,
  highlightRoom,
}) {
  const maxUnits = Math.max(4, ...floors.map((f) => f.apartments.length));
  const highlight = String(highlightRoom || "").toUpperCase();
  return (
    <div className="elevation-shell">
      <div className="elevation" style={{ "--cols": maxUnits }}>
        <div className="elevation-roof" aria-hidden="true">
          <span />
        </div>
        <div className="elevation-body">
        {floors.map((floor) => {
          const selected = floor.key === selectedKey;
          return (
            <div
              key={floor.key}
              className={`elevation-row${selected ? " is-selected" : ""}${floor.empty ? " is-empty" : ""}`}
            >
              <span className="elevation-label">{floor.label}</span>
              <button
                type="button"
                className="elevation-band"
                aria-pressed={selected}
                aria-label={`${floor.label}: ${floor.apartments.length} căn`}
                onClick={() => onSelect?.(floor)}
              >
                {Array.from({ length: maxUnits }, (_, i) => {
                  const apt = floor.apartments[i];
                  if (!apt) return <span key={i} className="elevation-cell" />;
                  const tone = getUnitTone ? getUnitTone(apt) : "vacant";
                  const mine = highlight && String(apt.roomNumber).toUpperCase() === highlight;
                  return (
                    <span key={i} className="elevation-cell" title={`${apt.roomNumber} · ${formatAreaNum(apt.area)} m²`}>
                      <i className={`unit-dot tone-${tone}${mine ? " is-mine" : ""}`} />
                    </span>
                  );
                })}
              </button>
              {selected && <span className="elevation-tag">{floor.label} · Đang chọn</span>}
            </div>
          );
        })}
        <div className="elevation-row is-lobby" aria-hidden="true">
          <span className="elevation-label">Sảnh</span>
          <span className="elevation-band lobby">
            <span className="lobby-door" />
          </span>
        </div>
        </div>
        <div className="elevation-ground" aria-hidden="true" />
      </div>
    </div>
  );
}

function areaM2(unit) {
  const n = Number(unit?.apt?.area);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function rowArea(units) {
  return units.reduce((sum, unit) => sum + areaM2(unit), 0);
}

/**
 * One metres-to-pixels scale for the whole floor. Every unit uses the same
 * band height, so drawn area (width × height) stays proportional to m².
 * A shorter row is not stretched to the plate: the leftover slab stays empty.
 */
function placeRow(units, x0, y, h, side, pxPerM2) {
  let x = x0;
  return units.map((unit) => {
    const w = areaM2(unit) > 0 ? areaM2(unit) * pxPerM2 : 0;
    const cell = { ...unit, x, y, w, h, side };
    x += w;
    return cell;
  });
}

/**
 * Architectural floor plan (mockup 02): units sized by m², arranged on both
 * sides of a corridor with a central lift lobby. Callouts are HTML buttons
 * overlaid at each unit's centre.
 */
export function FloorPlan({ units = [], selectedRoom, onSelectUnit }) {
  const W = 640;
  const H = 400;
  const pad = 14;
  const corridorY = 178;
  const corridorH = 44;
  const innerW = W - pad * 2;
  const topH = corridorY - pad;
  const bottomY = corridorY + corridorH;
  const bottomH = H - pad - bottomY;
  const bandH = Math.min(topH, bottomH);
  const topCount = Math.ceil(units.length / 2);
  const topUnits = units.slice(0, topCount);
  const bottomUnits = units.slice(topCount);
  const fullestRow = Math.max(rowArea(topUnits), rowArea(bottomUnits));
  const pxPerM2 = fullestRow > 0 ? innerW / fullestRow : innerW / Math.max(topUnits.length, 1);
  const top = placeRow(topUnits, pad, corridorY - bandH, bandH, "top", pxPerM2);
  const bottom = placeRow(bottomUnits, pad, bottomY, bandH, "bottom", pxPerM2);
  if (fullestRow <= 0) {
    const share = (row) => (row.length ? innerW / row.length : 0);
    let x = pad;
    for (const cell of top) {
      cell.w = share(top);
      cell.x = x;
      x += cell.w;
    }
    x = pad;
    for (const cell of bottom) {
      cell.w = share(bottom);
      cell.x = x;
      x += cell.w;
    }
  }
  const cells = [...top, ...bottom];

  if (units.length === 0) {
    return (
      <div className="floorplan is-empty">
        <p>Tầng này chưa khai báo căn hộ nào.</p>
      </div>
    );
  }

  return (
    <div className="floorplan">
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <pattern id="fpGrid" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M16 0H0V16" fill="none" stroke="var(--plan-grid)" strokeWidth="0.6" />
          </pattern>
          <filter id="fpGlow" x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="9" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="fpGlowStrong" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="14" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0.98  0 0.72 0 0 0.55  0 0 0.2 0 0  0 0 0 0.85 0"
              result="amber"
            />
            <feMerge>
              <feMergeNode in="amber" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect x="0" y="0" width={W} height={H} fill="url(#fpGrid)" />
        <rect x={pad} y={corridorY} width={W - pad * 2} height={corridorH} fill="var(--plan-corridor)" />
        {cells.map((c) => {
          const isSel = selectedRoom && c.apt.roomNumber === selectedRoom;
          const fill = isSel
            ? "var(--plan-selected)"
            : c.tone === "occupied"
              ? "var(--plan-occupied)"
              : c.tone === "temp"
                ? "var(--plan-temp)"
                : "var(--plan-unit)";
          const inner = c.side === "top";
          const doorY = inner ? c.y + c.h : c.y;
          const splitX = c.x + c.w * 0.56;
          const midY = c.y + c.h / 2;
          return (
            <g
              key={c.apt.id ?? c.apt.roomNumber}
              className={isSel ? "fp-unit is-selected" : "fp-unit"}
              data-room={c.apt.roomNumber}
              data-area={c.apt.area}
            >
              <rect
                x={c.x}
                y={c.y}
                width={c.w}
                height={c.h}
                fill={fill}
                stroke={isSel ? "#f59e0b" : "var(--plan-stroke)"}
                strokeWidth={isSel ? 3.5 : 2.4}
                filter={isSel ? "url(#fpGlowStrong)" : undefined}
              />
              <line x1={splitX} y1={c.y} x2={splitX} y2={c.y + c.h} stroke="var(--plan-line)" strokeWidth="1.4" />
              <line x1={splitX} y1={midY} x2={c.x + c.w} y2={midY} stroke="var(--plan-line)" strokeWidth="1.4" />
              <line
                x1={c.x + 8}
                y1={inner ? c.y + 6 : c.y + c.h - 6}
                x2={c.x + c.w - 8}
                y2={inner ? c.y + 6 : c.y + c.h - 6}
                stroke="var(--plan-window)"
                strokeWidth={isSel ? 3 : 2}
                strokeDasharray={isSel ? "10 5" : "6 8"}
                opacity={isSel ? 1 : 0.35}
              />
              <path
                d={inner
                  ? `M${c.x + 14} ${doorY} a16 16 0 0 1 16 -16`
                  : `M${c.x + 14} ${doorY} a16 16 0 0 0 16 16`}
                fill="none"
                stroke="var(--plan-stroke)"
                strokeWidth="1.2"
              />
            </g>
          );
        })}
        <g>
          <rect x={W / 2 - 46} y={corridorY - 46} width="92" height="46" fill="var(--plan-lobby)" stroke="var(--plan-stroke)" strokeWidth="2" />
          <rect x={W / 2 - 40} y={corridorY - 40} width="36" height="34" fill="var(--plan-lobby-car)" stroke="var(--plan-stroke)" />
          <rect x={W / 2 + 4} y={corridorY - 40} width="36" height="34" fill="var(--plan-lobby-car)" stroke="var(--plan-stroke)" />
          <path d={`M${W / 2 - 40} ${corridorY - 40}l36 34M${W / 2 - 4} ${corridorY - 40}l-36 34M${W / 2 + 4} ${corridorY - 40}l36 34M${W / 2 + 40} ${corridorY - 40}l-36 34`} stroke="var(--plan-line)" />
          <text x={W / 2} y={corridorY + corridorH / 2 + 4} textAnchor="middle" fontSize="12" fill="var(--text-muted)" fontFamily="Be Vietnam Pro, sans-serif">
            Sảnh thang máy
          </text>
        </g>
        <rect x={pad} y={pad} width={W - pad * 2} height={H - pad * 2} fill="none" stroke="var(--plan-wall)" strokeWidth="5" />
      </svg>
      {cells.map((c) => {
        const isSel = selectedRoom && c.apt.roomNumber === selectedRoom;
        return (
          <button
            type="button"
            key={c.apt.id ?? c.apt.roomNumber}
            className={`fp-callout tone-${c.tone}${isSel ? " is-selected" : ""}`}
            style={{
              left: `${((c.x + c.w / 2) / W) * 100}%`,
              top: `${((c.y + c.h / 2) / H) * 100}%`,
            }}
            onClick={() => onSelectUnit?.(c.apt)}
          >
            {isSel && (
              <span className="fp-callout-flag">
                Đang xem
                {c.people > 0 ? ` · ${c.people} cư dân` : ""}
              </span>
            )}
            <strong>
              {c.apt.roomNumber} · {formatAreaNum(c.apt.area)} m²
            </strong>
            <small>
              {c.note ??
                (c.people > 0
                  ? `${c.people} người · ${getUnitTier(c.apt.area).label}`
                  : "Trống")}
            </small>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Isometric glass tower for the landing page (mockup 01). Floors light up on
 * hover; `activeFloor` slides out toward the viewer with a cyan glow.
 */
export function IsoTower({ floors = 12, activeFloor, onHoverFloor, callout }) {
  const W = 140;
  const D = 140;
  const fh = Math.min(20, 240 / floors);
  const cos = Math.cos(Math.PI / 6);
  const sin = Math.sin(Math.PI / 6);
  const ox = 210;
  const oy = 270;
  const pt = (x, y, z) => [ox + (x - z) * cos, oy + (x + z) * sin - y];
  const poly = (...points) =>
    points.map((p) => pt(...p).map((n) => n.toFixed(1)).join(",")).join(" ");
  const H = floors * fh;
  const order = Array.from({ length: floors }, (_, i) => i).filter((i) => i + 1 !== activeFloor);
  if (activeFloor >= 1 && activeFloor <= floors) order.push(activeFloor - 1);

  function renderFloor(i) {
    const active = i + 1 === activeFloor;
    const o = active ? 12 : 0;
    const y0 = i * fh;
    const y1 = y0 + fh - 2;
    const X = (v) => v + o;
    const Z = (v) => v + o;
    const left = poly([X(0), y0, Z(D)], [X(W), y0, Z(D)], [X(W), y1, Z(D)], [X(0), y1, Z(D)]);
    const right = poly([X(W), y0, Z(D)], [X(W), y0, Z(0)], [X(W), y1, Z(0)], [X(W), y1, Z(D)]);
    const top = poly([X(0), y1, Z(0)], [X(W), y1, Z(0)], [X(W), y1, Z(D)], [X(0), y1, Z(D)]);
    const stroke = active ? "#22d3ee" : "#a5b4fc";
    const windows = [];
    for (let k = 0; k < 4; k += 1) {
      const u0 = 10 + k * (W / 4);
      const u1 = u0 + W / 4 - 16;
      windows.push(
        <polygon
          key={`l${k}`}
          points={poly([X(u0), y0 + 4, Z(D)], [X(u1), y0 + 4, Z(D)], [X(u1), y1 - 4, Z(D)], [X(u0), y1 - 4, Z(D)])}
          fill={active ? "#fde68a" : (i + k) % 4 === 1 ? "#fef3c7" : "#eef2ff"}
          stroke={active ? "#f59e0b" : "#c7d2fe"}
          strokeWidth="0.8"
        />,
        <polygon
          key={`r${k}`}
          points={poly([X(W), y0 + 4, Z(D - u0)], [X(W), y0 + 4, Z(D - u1)], [X(W), y1 - 4, Z(D - u1)], [X(W), y1 - 4, Z(D - u0)])}
          fill={active ? "#a5f3fc" : (i + k) % 5 === 2 ? "#fef3c7" : "#dbeafe"}
          stroke={active ? "#22d3ee" : "#c7d2fe"}
          strokeWidth="0.8"
        />,
      );
    }
    return (
      <g
        key={i}
        className={`iso-floor${active ? " is-active" : ""}`}
        onMouseEnter={() => onHoverFloor?.(i + 1)}
      >
        {active && (
          <polygon points={`${left} ${right}`} fill="#22d3ee" opacity="0.55" filter="url(#isoBlur)" />
        )}
        <polygon points={left} fill={active ? "#ecfeff" : "url(#isoLeft)"} stroke={stroke} strokeWidth={active ? 1.6 : 0.8} />
        <polygon points={right} fill={active ? "#cffafe" : "url(#isoRight)"} stroke={stroke} strokeWidth={active ? 1.6 : 0.8} />
        {active && <polygon points={top} fill="#f0fdfa" stroke={stroke} strokeWidth="1.6" />}
        {windows}
      </g>
    );
  }

  const [calloutX, calloutY] = pt(0, (activeFloor - 0.5) * fh, D);

  return (
    <svg className="iso-tower" viewBox="-110 -10 540 440" role="img" aria-label="Mô hình toà nhà BlueMoon">
      <defs>
        <linearGradient id="isoLeft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#eef2ff" />
          <stop offset="100%" stopColor="#c7d2fe" />
        </linearGradient>
        <linearGradient id="isoRight" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c7d2fe" />
          <stop offset="100%" stopColor="#a5b4fc" />
        </linearGradient>
        <filter id="isoBlur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <polygon points={poly([-34, -6, -34], [W + 34, -6, -34], [W + 34, -6, D + 34], [-34, -6, D + 34])} fill="#e0e7ff" stroke="#c7d2fe" />
      <polygon points={poly([-34, -6, D + 34], [W + 34, -6, D + 34], [W + 34, -14, D + 34], [-34, -14, D + 34])} fill="#c7d2fe" />
      <polygon points={poly([W + 34, -6, D + 34], [W + 34, -6, -34], [W + 34, -14, -34], [W + 34, -14, D + 34])} fill="#a5b4fc" />
      {order.map(renderFloor)}
      <polygon points={poly([0, H, 0], [W, H, 0], [W, H, D], [0, H, D])} fill="#eef2ff" stroke="#a5b4fc" />
      <polygon points={poly([30, H, 30], [80, H, 30], [80, H, 80], [30, H, 80])} fill="#c7d2fe" />
      <polygon points={poly([30, H, 80], [80, H, 80], [80, H + 22, 80], [30, H + 22, 80])} fill="#e0e7ff" stroke="#a5b4fc" strokeWidth="0.8" />
      <polygon points={poly([80, H, 80], [80, H, 30], [80, H + 22, 30], [80, H + 22, 80])} fill="#c7d2fe" stroke="#a5b4fc" strokeWidth="0.8" />
      <polygon points={poly([30, H + 22, 30], [80, H + 22, 30], [80, H + 22, 80], [30, H + 22, 80])} fill="#f8fafc" stroke="#a5b4fc" strokeWidth="0.8" />
      {callout && activeFloor >= 1 && (
        <g className="iso-callout">
          <line x1={calloutX - 6} y1={calloutY} x2={calloutX - 34} y2={calloutY} stroke="#22d3ee" strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x={calloutX - 176} y={calloutY - 34} width="142" height="68" rx="12" fill="#ffffff" stroke="#a5f3fc" />
          <text x={calloutX - 162} y={calloutY - 12} fontSize="13" fontWeight="700" fill="#0f172a">{callout.title}</text>
          {callout.lines.map((line, n) => (
            <text key={line} x={calloutX - 162} y={calloutY + 8 + n * 16} fontSize="10.5" fill="#475569">{line}</text>
          ))}
        </g>
      )}
    </svg>
  );
}

/**
 * Front facade for the resident portal (mockup 06): window grid per floor
 * with the resident's own unit lit up and a callout pinned above it.
 */
export function TowerFacade({ floors, highlightRoom, callout }) {
  const highlight = String(highlightRoom || "").toUpperCase();
  const cols = Math.max(4, ...floors.map((f) => f.apartments.length));
  return (
    <div className="facade" style={{ "--cols": cols }}>
      <div className="facade-crown" aria-hidden="true" />
      <div className="facade-tower">
        {floors.map((floor) => {
          const isMineFloor = floor.apartments.some(
            (a) => String(a.roomNumber).toUpperCase() === highlight,
          );
          return (
            <div key={floor.key} className={`facade-floor${isMineFloor ? " is-mine" : ""}`}>
              <span className="facade-floor-label">{floor.short}</span>
              <div className="facade-windows">
                {Array.from({ length: cols }, (_, i) => {
                  const apt = floor.apartments[i];
                  const mine = apt && String(apt.roomNumber).toUpperCase() === highlight;
                  return (
                    <span
                      key={i}
                      className={`facade-window${apt ? " has-unit" : ""}${mine ? " is-mine" : ""}`}
                      title={apt ? apt.roomNumber : undefined}
                    >
                      {mine && callout && <span className="facade-callout">{callout}</span>}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div className="facade-lobby" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}

/** Compact mini floor plan thumbnail used on the resident card (mockup 06). */
export function UnitThumbnail({ area }) {
  const tier = getUnitTier(area);
  return (
    <svg className="unit-thumb" viewBox="0 0 120 80" aria-hidden="true">
      <rect x="4" y="4" width="112" height="72" rx="4" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2.5" />
      <line x1="62" y1="4" x2="62" y2="76" stroke="#cbd5e1" strokeWidth="1.5" />
      {tier.rooms >= 2 && <line x1="62" y1="40" x2="116" y2="40" stroke="#cbd5e1" strokeWidth="1.5" />}
      {tier.rooms >= 3 && <line x1="89" y1="4" x2="89" y2="40" stroke="#cbd5e1" strokeWidth="1.5" />}
      <rect x="12" y="50" width="30" height="16" rx="3" fill="#e0e7ff" />
      <rect x="70" y="12" width="14" height="20" rx="2" fill="#fde68a" />
      {tier.rooms >= 2 && <rect x="70" y="48" width="30" height="20" rx="2" fill="#fde68a" opacity="0.7" />}
      <circle cx="26" cy="22" r="8" fill="#bbf7d0" />
      <line x1="10" y1="7" x2="56" y2="7" stroke="#7dd3fc" strokeWidth="3" strokeDasharray="6 3" />
    </svg>
  );
}
