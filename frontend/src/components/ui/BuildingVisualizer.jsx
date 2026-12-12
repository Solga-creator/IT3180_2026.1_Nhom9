import { useEffect } from "react";
import { Icon } from "./Icons.jsx";
import { RoomBadge } from "./RoomBadge.jsx";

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
      map.set(info.key, {
        ...info,
        apartments: [],
        totalArea: 0,
      });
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
  // Architectural elevation order: top floor -> ground floor
  return floors.sort((a, b) => b.order - a.order);
}

export function getUnitTier(area) {
  const n = Number(area) || 0;
  if (n >= 85) return { label: "Căn góc 3PN", rooms: 3, tone: "positive" };
  if (n >= 65) return { label: "Căn chuẩn 2PN", rooms: 2, tone: "info" };
  return { label: "Căn Studio / 1PN", rooms: 1, tone: "neutral" };
}

/**
 * Architectural floor-plan SVG shaped like an actual apartment unit
 * (outer walls, glazed balcony bay, interior partitions by m² tier, and entrance door swing arc).
 */
export function ApartmentBlueprintSvg({
  area = 60,
  isHighlighted = false,
}) {
  const tier = getUnitTier(area);
  const stroke = isHighlighted ? "#d97706" : "#0d9488";
  const fillBg = isHighlighted ? "#fffbeb" : "#f0fdfa";
  const roomFill = isHighlighted ? "rgba(251, 191, 36, 0.16)" : "rgba(13, 148, 136, 0.1)";

  return (
    <svg
      className="apt-floorplan-svg"
      viewBox="0 0 220 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer apartment slab */}
      <rect
        x="6"
        y="6"
        width="208"
        height="64"
        rx="5"
        fill={fillBg}
        stroke={stroke}
        strokeWidth="2"
      />
      {/* Top glazed balcony / window bay */}
      <line x1="26" y1="6" x2="194" y2="6" stroke="#38bdf8" strokeWidth="3.5" />
      {/* Living space tint */}
      <rect x="10" y="10" width="96" height="56" rx="2" fill={roomFill} />
      {/* Main partition wall */}
      <line
        x1="108"
        y1="6"
        x2="108"
        y2="50"
        stroke={stroke}
        strokeWidth="1.6"
      />
      {/* Bedroom / extra partitions scaled by apartment m² */}
      {tier.rooms >= 2 && (
        <line
          x1="108"
          y1="38"
          x2="214"
          y2="38"
          stroke={stroke}
          strokeWidth="1.4"
          strokeDasharray="3 2"
        />
      )}
      {tier.rooms >= 3 && (
        <line
          x1="162"
          y1="6"
          x2="162"
          y2="38"
          stroke={stroke}
          strokeWidth="1.4"
        />
      )}
      {/* Entrance doorway swing arc on bottom wall */}
      <path
        d="M 42 70 L 42 54 A 16 16 0 0 1 58 70"
        stroke={stroke}
        strokeWidth="1.5"
        fill="none"
      />
      {/* Subtle room labels */}
      <text
        x="20"
        y="34"
        fill={stroke}
        fontSize="9.5"
        fontFamily="var(--font-mono)"
        fontWeight="600"
      >
        {formatAreaNum(area)} m²
      </text>
      <text
        x="20"
        y="47"
        fill="#64748b"
        fontSize="8"
        fontFamily="var(--font-sans)"
      >
        {tier.label}
      </text>
      <text
        x="118"
        y="25"
        fill="#64748b"
        fontSize="8"
        fontFamily="var(--font-sans)"
      >
        {tier.rooms >= 3 ? "PN1 · PN2" : "Phòng ngủ"}
      </text>
      {tier.rooms >= 2 && (
        <text
          x="118"
          y="56"
          fill="#64748b"
          fontSize="8"
          fontFamily="var(--font-sans)"
        >
          Bếp &amp; WC
        </text>
      )}
    </svg>
  );
}

/**
 * Interactive Whole-Building Elevation Visualizer.
 * Clicking a floor triggers onSelectFloor(floor) to open the highlighted popup or focus card.
 */
export function BuildingTowerVisual({
  apartments = [],
  selectedFloorKey = null,
  onSelectFloor,
  highlightRoomNumber = null,
  residentCountsByRoom = null,
  title = "Mô hình tòa nhà BlueMoon",
  subtitle = "Chạm vào từng tầng để mở mặt bằng căn hộ & phân tích chuyên sâu",
}) {
  const floors = groupApartmentsByFloor(apartments);
  const normHighlight = highlightRoomNumber
    ? String(highlightRoomNumber).trim().toLowerCase()
    : null;

  const totalArea = apartments.reduce((s, a) => s + (Number(a.area) || 0), 0);

  return (
    <div className="building-visualizer-card">
      <div className="building-vis-head">
        <div>
          <div className="row-actions" style={{ gap: "8px", marginBottom: "4px" }}>
            <span
              className="domain-pill"
              style={{
                background: "rgba(45, 212, 191, 0.16)",
                color: "#99f6e4",
                borderColor: "rgba(45, 212, 191, 0.35)",
              }}
            >
              <Icon name="building" size={13} />
              {floors.length} tầng · {apartments.length} căn hộ
            </span>
            {highlightRoomNumber && (
              <span
                className="domain-pill"
                style={{
                  background: "rgba(251, 191, 36, 0.2)",
                  color: "#fde68a",
                  borderColor: "rgba(251, 191, 36, 0.45)",
                }}
              >
                <Icon name="mapPin" size={13} />
                Căn của bạn: P.{highlightRoomNumber}
              </span>
            )}
          </div>
          <h2>{title}</h2>
          <p className="building-vis-sub">{subtitle}</p>
        </div>
      </div>

      {floors.length === 0 ? (
        <div
          style={{
            padding: "28px 16px",
            textAlign: "center",
            color: "rgba(219,234,248,0.75)",
            border: "1px dashed rgba(148,184,214,0.3)",
            borderRadius: "14px",
          }}
        >
          Chưa có dữ liệu tầng căn hộ.
        </div>
      ) : (
        <div className="tower-frame">
          <div className="tower-spire" aria-hidden="true" />
          <div className="tower-crown" aria-hidden="true">
            BLUEMOON SE09
          </div>

          <div className="tower-stack" role="list" aria-label="Danh sách các tầng tòa nhà">
            {floors.map((floor) => {
              const hasMyUnit =
                normHighlight &&
                floor.apartments.some(
                  (a) =>
                    String(a.roomNumber).trim().toLowerCase() === normHighlight,
                );
              const isSelected = selectedFloorKey === floor.key;
              const floorResidents = residentCountsByRoom
                ? floor.apartments.reduce(
                    (sum, a) =>
                      sum + (residentCountsByRoom.get(String(a.roomNumber)) || 0),
                    0,
                  )
                : null;

              return (
                <button
                  key={floor.key}
                  type="button"
                  role="listitem"
                  onClick={() => onSelectFloor?.(floor)}
                  className={`floor-slab${isSelected ? " is-selected" : ""}${hasMyUnit ? " is-my-floor" : ""}`}
                  aria-label={`${floor.label}, ${floor.apartments.length} căn hộ, tổng diện tích ${formatAreaNum(floor.totalArea)} mét vuông`}
                >
                  <span className="floor-tag">
                    <strong>{floor.label}</strong>
                    <span>
                      {floor.apartments.length} căn
                      {floorResidents !== null ? ` · ${floorResidents} người` : ""}
                    </span>
                  </span>

                  <span className="floor-windows">
                    {floor.apartments.map((apt) => {
                      const isMine =
                        normHighlight &&
                        String(apt.roomNumber).trim().toLowerCase() ===
                          normHighlight;
                      return (
                        <span
                          key={apt.id || apt.roomNumber}
                          className={`floor-window${isMine ? " is-my-unit" : ""}`}
                        >
                          {isMine && <Icon name="mapPin" size={12} />}
                          <span>P.{apt.roomNumber}</span>
                        </span>
                      );
                    })}
                  </span>

                  <span className="floor-area-chip">
                    {formatAreaNum(floor.totalArea)} m²
                  </span>
                </button>
              );
            })}
          </div>

          <div className="tower-plinth">
            <span className="row-actions" style={{ gap: "6px" }}>
              <Icon name="door" size={14} />
              <span>Sảnh chính BlueMoon</span>
            </span>
            <span className="mono">{formatAreaNum(totalArea)} m² GFA</span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Highlighted Floor Pop-up Modal with glowing border & concise floor analytics
 * when a user clicks on any floor in the Building Visualizer.
 */
export function FloorSpotlightModal({
  floor,
  totalBuildingArea = 0,
  residentCountsByRoom = null,
  canEdit = false,
  onClose,
  onNavigateResidents,
  onNavigateBilling,
  onEditApartment,
}) {
  useEffect(() => {
    if (!floor) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [floor, onClose]);

  if (!floor) return null;

  const sharePct =
    totalBuildingArea > 0
      ? Math.round((floor.totalArea / totalBuildingArea) * 100)
      : 0;
  const avgFloorArea =
    floor.apartments.length > 0 ? floor.totalArea / floor.apartments.length : 0;
  const floorResidents = residentCountsByRoom
    ? floor.apartments.reduce(
        (s, a) => s + (residentCountsByRoom.get(String(a.roomNumber)) || 0),
        0,
      )
    : null;
  const occupiedUnits = residentCountsByRoom
    ? floor.apartments.filter(
        (a) => (residentCountsByRoom.get(String(a.roomNumber)) || 0) > 0,
      ).length
    : null;

  return (
    <div
      className="floor-spotlight-overlay no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Mặt bằng chi tiết ${floor.label}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="floor-spotlight-dialog">
        <div
          className="row-actions"
          style={{
            justifyContent: "space-between",
            paddingBottom: "var(--space-3)",
            marginBottom: "var(--space-4)",
            borderBottom: "1px solid var(--border-hairline)",
          }}
        >
          <div className="row-actions" style={{ gap: "12px" }}>
            <span className="domain-icon-box dom-apt" style={{ width: 42, height: 42 }}>
              <Icon name="layers" size={20} />
            </span>
            <div>
              <div className="row-actions" style={{ gap: "8px" }}>
                <h2 style={{ margin: 0, fontSize: "1.25rem" }}>
                  Mặt cắt mặt bằng {floor.label}
                </h2>
                <span className="domain-pill dom-apt">
                  Đang chiếu sáng {floor.apartments.length} căn hộ
                </span>
              </div>
              <small>
                Phân tích tỷ trọng diện tích sàn, cấu trúc phòng và mật độ nhân khẩu trên tầng
              </small>
            </div>
          </div>

          <button type="button" className="secondary" onClick={onClose}>
            <Icon name="close" size={16} />
            <span>Đóng</span>
          </button>
        </div>

        {/* Concise Floor Visual Analytics Strip */}
        <div className="kpi-grid" style={{ marginTop: 0, marginBottom: "var(--space-4)" }}>
          <div className="kpi-card featured">
            <span className="kpi-label">Tổng diện tích {floor.label}</span>
            <strong className="kpi-value">{formatAreaNum(floor.totalArea)} m²</strong>
            <small>{sharePct}% tổng diện tích toàn tòa</small>
          </div>
          <div className="kpi-card dom-apt">
            <span className="kpi-label">Bình quân / căn trên tầng</span>
            <strong className="kpi-value">{formatAreaNum(avgFloorArea)} m²</strong>
            <small>{floor.apartments.length} căn hộ trên mặt sàn</small>
          </div>
          <div className="kpi-card dom-res">
            <span className="kpi-label">Mật độ cư trú hiện tại</span>
            <strong className="kpi-value">
              {floorResidents !== null ? `${floorResidents} nhân khẩu` : `${floor.apartments.length} hộ`}
            </strong>
            <small>
              {occupiedUnits !== null
                ? `${occupiedUnits}/${floor.apartments.length} căn đang có người ở`
                : "Theo hồ sơ hộ khẩu"}
            </small>
          </div>
        </div>

        {/* Visual Floor Area Share Bar */}
        <div
          className="surface-card"
          style={{
            padding: "12px 16px",
            marginBottom: "var(--space-4)",
            background: "var(--bg-subtle)",
          }}
        >
          <div
            className="row-actions"
            style={{ justifyContent: "space-between", marginBottom: "6px", fontSize: "0.82rem" }}
          >
            <span className="muted">Phân bổ diện tích các căn hộ trong {floor.label}</span>
            <span className="mono">{formatAreaNum(floor.totalArea)} m² (100%)</span>
          </div>
          <div className="analytics-meter-track" style={{ height: 12, gap: 3 }}>
            {floor.apartments.map((apt, idx) => {
              const pct =
                floor.totalArea > 0
                  ? Math.max(8, Math.round(((Number(apt.area) || 0) / floor.totalArea) * 100))
                  : 100;
              const palette = ["#0d9488", "#0284c7", "#059669", "#d97706"];
              return (
                <div
                  key={apt.id || apt.roomNumber}
                  className="analytics-meter-fill"
                  title={`P.${apt.roomNumber}: ${apt.area} m²`}
                  style={{
                    width: `${pct}%`,
                    background: palette[idx % palette.length],
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Apartment-Shaped Blueprint Cards */}
        <div className="blueprint-grid">
          {floor.apartments.map((apt) => {
            const memberCount = residentCountsByRoom
              ? residentCountsByRoom.get(String(apt.roomNumber)) || 0
              : null;
            const unitShare =
              floor.totalArea > 0
                ? Math.round(((Number(apt.area) || 0) / floor.totalArea) * 100)
                : 100;

            return (
              <article key={apt.id || apt.roomNumber} className="apt-blueprint-card dom-apt">
                <div className="row-actions" style={{ justifyContent: "space-between" }}>
                  <RoomBadge roomNumber={apt.roomNumber} />
                  <span className="mono muted" style={{ fontSize: "0.78rem" }}>
                    {unitShare}% sàn tầng
                  </span>
                </div>

                <ApartmentBlueprintSvg area={apt.area} />

                <div
                  className="row-actions"
                  style={{ justifyContent: "space-between", fontSize: "0.84rem" }}
                >
                  <span>
                    Diện tích: <strong className="mono">{formatAreaNum(apt.area)} m²</strong>
                  </span>
                  {memberCount !== null && (
                    <span
                      className={`status-badge tone-${memberCount > 0 ? "positive" : "neutral"}`}
                    >
                      <span className="status-dot" />
                      {memberCount > 0 ? `${memberCount} người` : "Trống"}
                    </span>
                  )}
                </div>

                <div className="row-actions" style={{ marginTop: "auto" }}>
                  {onNavigateResidents && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        onClose?.();
                        onNavigateResidents(apt);
                      }}
                    >
                      <Icon name="users" size={14} />
                      <span>Nhân khẩu</span>
                    </button>
                  )}
                  {onNavigateBilling && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        onClose?.();
                        onNavigateBilling(apt);
                      }}
                    >
                      <Icon name="invoice" size={14} />
                      <span>Bảng thu</span>
                    </button>
                  )}
                  {canEdit && onEditApartment && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        onClose?.();
                        onEditApartment(apt);
                      }}
                    >
                      <Icon name="edit" size={14} />
                      <span>Sửa</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
