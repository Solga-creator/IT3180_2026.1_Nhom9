import ResidentBillingPanel from "../components/billing/ResidentBillingPanel.jsx";
import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api.js";
import { useAuth } from "../contexts/useAuth.js";
import { Icon } from "../components/ui/Icons.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { Avatar } from "../components/ui/Visuals.jsx";
import {
  FloorPlan,
  TowerFacade,
  UnitThumbnail,
} from "../components/ui/BuildingVisualizer.jsx";
import {
  buildElevationFloors,
  formatAreaNum,
  getUnitTier,
  parseFloorInfo,
} from "../utils/buildingHelpers.js";

function formatDateVN(isoDate) {
  if (!isoDate) return "—";
  const parts = String(isoDate).slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatRangeVN(startDate, endDate) {
  if (!startDate) return "";
  return endDate
    ? `${formatDateVN(startDate)} – ${formatDateVN(endDate)}`
    : `Từ ${formatDateVN(startDate)}`;
}

const RELATION_META = {
  "Chủ hộ": { icon: "crown", color: "#f59e0b" },
  "Vợ/chồng": { icon: "heart", color: "#f43f5e" },
  Con: { icon: "graduation", color: "#0ea5e9" },
  "Cha/mẹ": { icon: "user", color: "#64748b" },
  "Anh/chị/em": { icon: "users", color: "#8b5cf6" },
};

function relationMeta(relationship) {
  return RELATION_META[relationship] || { icon: "user", color: "#64748b" };
}

export default function ResidentHomePage() {
  const { user } = useAuth();
  const [residence, setResidence] = useState(null);
  const [buildingRooms, setBuildingRooms] = useState([]);
  const [showFloorPlan, setShowFloorPlan] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api("/api/auth/residence"),
      api("/api/auth/building-map").catch(() => ({ apartments: [] })),
    ])
      .then(([resData, mapData]) => {
        if (!active) return;
        setResidence(resData.residence);
        setBuildingRooms(mapData.apartments || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const buildingApartments = useMemo(() => {
    if (!residence?.roomNumber) return buildingRooms;
    const hasMyRoom = buildingRooms.some(
      (r) => String(r.roomNumber).toLowerCase() === String(residence.roomNumber).toLowerCase(),
    );
    return hasMyRoom
      ? buildingRooms
      : [...buildingRooms, { id: "my-unit", roomNumber: residence.roomNumber, area: residence.area || 0 }];
  }, [buildingRooms, residence]);

  const floors = useMemo(() => buildElevationFloors(buildingApartments), [buildingApartments]);
  const myFloor = residence?.roomNumber ? parseFloorInfo(residence.roomNumber) : null;
  const myFloorUnits = (floors.find((f) => f.key === myFloor?.key)?.apartments || []).map((apt) => ({
    apt,
    tone: "vacant",
    note: getUnitTier(apt.area).label.replace("Căn ", ""),
  }));
  const tier = getUnitTier(residence?.area);
  const members = Array.isArray(residence?.members) ? residence.members : [];

  return (
    <section>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {!residence && !error && <p className="muted">Đang tải hồ sơ căn hộ…</p>}

      {residence && (
        <div className="split">
          <div className="card tower-card">
            <div className="card-head">
              <h2 className="card-title caps">Mô hình toà nhà</h2>
              <span className="chip soft">Tháp B · BlueMoon Tower</span>
            </div>
            <TowerFacade
              floors={floors}
              highlightRoom={residence.roomNumber}
              callout={
                <>
                  <span className="row-actions" style={{ gap: 8 }}>
                    <span className="domain-icon-box dom-apt" style={{ width: 30, height: 30, borderRadius: 9 }}>
                      <Icon name="building" size={15} />
                    </span>
                    <strong>Căn hộ của bạn · {residence.roomNumber}</strong>
                  </span>
                  <small className="facade-callout-meta">
                    <span><Icon name="layers" size={12} /> {myFloor?.label}</span>
                    <span><Icon name="ruler" size={12} /> {residence.area ? `${formatAreaNum(residence.area)} m²` : "—"}</span>
                    <span><Icon name="calendar" size={12} /> {residence.currentStatus || "Thường trú"}</span>
                  </small>
                </>
              }
            />
            <div className="unit-card">
              <UnitThumbnail area={residence.area} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong>Sơ đồ căn hộ {residence.roomNumber}</strong>
                <small>
                  {tier.label} · {tier.rooms} PN · {residence.area ? `${formatAreaNum(residence.area)} m²` : "—"}
                </small>
              </div>
              <button type="button" className="secondary sm" onClick={() => setShowFloorPlan(true)}>
                <Icon name="cube" size={15} />
                <span>Xem 3D</span>
              </button>
            </div>
          </div>

          <div className="stack">
            <div className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Thành viên trong hộ ({members.length || residence.memberCount || 1})</h2>
                  <p className="card-sub">
                    <Icon name="crown" size={12} /> Chủ hộ:{" "}
                    <strong>{residence.headName || "Chưa cập nhật Chủ hộ"}</strong>
                  </p>
                </div>
                <span className="chip soft">
                  <Icon name="idCard" size={13} />
                  {residence.fullName || user.fullName} · {residence.relationship || "Thành viên"}
                </span>
              </div>
              <div className="member-grid">
                {members.map((member) => {
                  const meta = relationMeta(member.relationship);
                  return (
                    <article key={member.id} className="member-card lift">
                      <Avatar name={member.fullName} size={44} />
                      <div className="member-card-body">
                        <strong>{member.fullName}</strong>
                        <small className="member-relation">
                          <span style={{ color: meta.color }}>
                            <Icon name={meta.icon} size={13} />
                          </span>
                          {member.relationship}
                        </small>
                      </div>
                      <StatusBadge status={member.currentStatus} />
                    </article>
                  );
                })}
              </div>

              <details className="dossier-details">
                <summary>
                  <Icon name="fileText" size={15} />
                  <span>Hồ sơ hành chính &amp; lịch sử biến động cư trú</span>
                </summary>
                <div className="table-scroll" style={{ marginTop: "var(--space-3)" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Họ và tên</th>
                        <th>Ngày sinh</th>
                        <th>Số CCCD (đã bảo mật)</th>
                        <th>Quan hệ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((member) => (
                        <tr key={member.id}>
                          <td>{member.fullName}</td>
                          <td className="mono">{formatDateVN(member.birthDate)}</td>
                          <td className="mono">{member.cccd || "—"}</td>
                          <td>{member.relationship}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {Array.isArray(residence.residencyHistory) && residence.residencyHistory.length > 0 && (
                  <ol className="vtimeline" style={{ marginTop: "var(--space-4)" }}>
                    {residence.residencyHistory.map((item) => (
                      <li key={item.id}>
                        <span className="vtimeline-dot" />
                        <div>
                          <strong>{item.residentName}</strong>{" "}
                          <StatusBadge status={item.status} />
                          <small className="mono">{formatRangeVN(item.startDate, item.endDate)}</small>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </details>
            </div>

            <ResidentBillingPanel compact />
          </div>
        </div>
      )}

      {showFloorPlan && residence && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="my-floor-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowFloorPlan(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setShowFloorPlan(false);
          }}
        >
          <div className="modal-card wide">
            <div className="modal-heading">
              <h2 id="my-floor-title">{myFloor?.label} · Mặt bằng tầng</h2>
              <button
                type="button"
                className="ghost icon-only"
                aria-label="Đóng"
                autoFocus
                onClick={() => setShowFloorPlan(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <FloorPlan units={myFloorUnits} selectedRoom={residence.roomNumber} />
            <p className="hint" style={{ marginTop: "var(--space-3)", marginBottom: 0 }}>
              Căn của bạn được đánh dấu màu hổ phách. Thông tin cư trú của các căn khác không hiển thị với cư dân.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
