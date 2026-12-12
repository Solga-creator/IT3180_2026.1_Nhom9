import ResidentBillingPanel from "../components/billing/ResidentBillingPanel.jsx";
import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api.js";
import { useAuth } from "../contexts/useAuth.js";
import { Icon } from "../components/ui/Icons.jsx";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import {
  ApartmentBlueprintSvg,
  BuildingTowerVisual,
  FloorSpotlightModal,
  groupApartmentsByFloor,
  parseFloorInfo,
} from "../components/ui/BuildingVisualizer.jsx";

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

function relationshipIcon(relationship) {
  if (relationship === "Chủ hộ") return "crown";
  if (relationship === "Vợ/chồng") return "heart";
  return "user";
}

export default function ResidentHomePage() {
  const { user } = useAuth();
  const [residence, setResidence] = useState(null);
  const [buildingRooms, setBuildingRooms] = useState([]);
  const [spotlightFloorKey, setSpotlightFloorKey] = useState(null);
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

  const effectiveBuildingApartments = useMemo(() => {
    if (buildingRooms.length > 0) {
      const hasMyRoom =
        residence?.roomNumber &&
        buildingRooms.some(
          (r) =>
            String(r.roomNumber).toLowerCase() ===
            String(residence.roomNumber).toLowerCase(),
        );
      if (hasMyRoom || !residence?.roomNumber) return buildingRooms;
      return [
        ...buildingRooms,
        {
          id: "my-unit",
          roomNumber: residence.roomNumber,
          area: residence.area || 60,
        },
      ];
    }
    if (!residence?.roomNumber) return [];
    return [
      { roomNumber: "301", area: 95 },
      { roomNumber: "201", area: 82 },
      { roomNumber: "101", area: 75.5 },
      {
        id: "my-unit",
        roomNumber: residence.roomNumber,
        area: residence.area || 60,
      },
    ];
  }, [buildingRooms, residence]);

  const floors = useMemo(
    () => groupApartmentsByFloor(effectiveBuildingApartments),
    [effectiveBuildingApartments],
  );
  const totalBuildingArea = effectiveBuildingApartments.reduce(
    (s, a) => s + (Number(a.area) || 0),
    0,
  );
  const spotlightFloor = useMemo(
    () => floors.find((f) => f.key === spotlightFloorKey) || null,
    [floors, spotlightFloorKey],
  );
  const myFloor = residence?.roomNumber
    ? parseFloorInfo(residence.roomNumber)
    : null;

  return (
    <section>
      <div className="page-header dom-apt">
        <div>
          <div className="page-header-title-row">
            <span className="domain-icon-box dom-apt">
              <Icon name="building" size={20} />
            </span>
            <div>
              <h1 className="page-title">Căn hộ của tôi</h1>
              <p className="page-subtitle">
                Vị trí căn hộ trên tòa nhà BlueMoon, danh sách thành viên hộ khẩu
                và hóa đơn nghĩa vụ tài chính của hộ.
              </p>
            </div>
          </div>
        </div>
        {residence && (
          <div className="page-actions">
            <a href="#section-members" className="btn secondary">
              <Icon name="users" size={15} />
              <span>Thành viên ({residence.memberCount || 1})</span>
            </a>
            <a href="#section-invoices" className="btn">
              <Icon name="invoice" size={15} />
              <span>Hóa đơn &amp; Quỹ</span>
            </a>
          </div>
        )}
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {residence && (
        <div className="side-by-side" style={{ marginBottom: "var(--space-6)" }}>
          {/* Left Column: Whole Building Visual Highlighting Specific User Apartment */}
          <aside className="sticky-visual-col" style={{ display: "grid", gap: "var(--space-4)" }}>
            <BuildingTowerVisual
              apartments={effectiveBuildingApartments}
              highlightRoomNumber={residence.roomNumber}
              selectedFloorKey={spotlightFloorKey}
              onSelectFloor={(floor) => setSpotlightFloorKey(floor.key)}
              title="Định vị căn hộ trên tòa nhà"
              subtitle={`Căn P.${residence.roomNumber} (${myFloor?.label || "Tầng cư trú"}) được đánh dấu sáng màu vàng hổ phách · Nhấp từng tầng để xem mặt cắt`}
            />

            <div className="apt-blueprint-card dom-apt">
              <div
                className="row-actions"
                style={{ justifyContent: "space-between" }}
              >
                <div className="row-actions">
                  <span className="domain-icon-box dom-apt" style={{ width: 32, height: 32 }}>
                    <Icon name="floorPlan" size={16} />
                  </span>
                  <div>
                    <strong style={{ display: "block", fontSize: "0.92rem" }}>
                      Mặt bằng căn hộ P.{residence.roomNumber}
                    </strong>
                    <small>{myFloor?.label} · Tòa nhà BlueMoon SE09</small>
                  </div>
                </div>
                <StatusBadge status={residence.currentStatus || "Thường trú"} />
              </div>

              <ApartmentBlueprintSvg
                area={residence.area || 60}
                isHighlighted={true}
              />

              <div
                className="row-actions"
                style={{ justifyContent: "space-between", fontSize: "0.84rem" }}
              >
                <span>
                  Diện tích tính phí:{" "}
                  <strong className="mono">
                    {residence.area ? `${residence.area} m²` : "—"}
                  </strong>
                </span>
                <span className="domain-pill dom-res">
                  <Icon name="users" size={13} />
                  {residence.memberCount || 1} thành viên
                </span>
              </div>
            </div>
          </aside>

          {/* Right Column: Apartment Dossier + Household Members */}
          <div style={{ display: "grid", gap: "var(--space-5)", minWidth: 0 }}>
            <div className="dossier-card" style={{ marginBottom: 0 }}>
              <div className="dossier-header">
                <div className="row-actions">
                  <RoomBadge roomNumber={residence.roomNumber} />
                  <h2>Hồ sơ căn hộ</h2>
                </div>
                <StatusBadge status={residence.currentStatus || "Thường trú"} />
              </div>

              <div className="dossier-meta-grid">
                <div className="dossier-meta-item">
                  <span className="kpi-label">
                    <Icon name="floorPlan" size={13} /> Diện tích sàn
                  </span>
                  <span className="kpi-value">
                    {residence.area ? `${residence.area} m²` : "—"}
                  </span>
                </div>
                <div className="dossier-meta-item">
                  <span className="kpi-label">
                    <Icon name="crown" size={13} /> Chủ hộ
                  </span>
                  <span
                    className="kpi-value"
                    style={{
                      fontFamily: "var(--font-sans)",
                      fontSize: "1.08rem",
                    }}
                  >
                    {residence.headName || "Chưa cập nhật Chủ hộ"}
                  </span>
                </div>
                <div className="dossier-meta-item">
                  <span className="kpi-label">
                    <Icon name="users" size={13} /> Nhân khẩu đang cư trú
                  </span>
                  <span className="kpi-value">{residence.memberCount || 1}</span>
                </div>
              </div>

              <div className="dossier-footer">
                <span className="row-actions" style={{ gap: "6px" }}>
                  <Icon name="idCard" size={15} />
                  <span>
                    Hồ sơ đăng nhập:{" "}
                    <strong style={{ color: "var(--text-primary)" }}>
                      {residence.fullName || user.fullName}
                    </strong>{" "}
                    ({residence.relationship || "Thành viên"})
                  </span>
                </span>
              </div>
            </div>

            {Array.isArray(residence.members) && residence.members.length > 0 && (
              <div id="section-members" className="surface-card dom-res">
                <div
                  className="row-actions"
                  style={{
                    justifyContent: "space-between",
                    marginBottom: "var(--space-4)",
                  }}
                >
                  <div className="row-actions" style={{ gap: "10px" }}>
                    <span className="domain-icon-box dom-res">
                      <Icon name="users" size={19} />
                    </span>
                    <div>
                      <h2 style={{ margin: 0 }}>Thành viên đang cư trú trong hộ</h2>
                      <small>
                        Danh sách nhân khẩu gắn với căn hộ P.{residence.roomNumber}
                      </small>
                    </div>
                  </div>
                  <span className="domain-pill dom-res">
                    <Icon name="userCheck" size={13} />
                    {residence.members.length} thành viên
                  </span>
                </div>

                {/* Visual Member Cards */}
                <div className="member-cards-grid" style={{ marginBottom: "var(--space-4)" }}>
                  {residence.members.map((member) => {
                    const isHead = member.relationship === "Chủ hộ";
                    return (
                      <article
                        key={member.id}
                        className="member-visual-card dom-res"
                      >
                        <div
                          className="row-actions"
                          style={{ justifyContent: "space-between" }}
                        >
                          <div className="row-actions" style={{ gap: "9px" }}>
                            <span className="domain-icon-box dom-res" style={{ width: 34, height: 34 }}>
                              <Icon
                                name={relationshipIcon(member.relationship)}
                                size={16}
                              />
                            </span>
                            <div>
                              <strong style={{ display: "block", fontSize: "0.93rem" }}>
                                {member.fullName}
                              </strong>
                              <small>{member.relationship}</small>
                            </div>
                          </div>
                          {isHead && (
                            <span className="domain-pill dom-res">Chủ hộ</span>
                          )}
                        </div>

                        <div
                          className="row-actions"
                          style={{ justifyContent: "space-between", marginTop: "auto" }}
                        >
                          <StatusBadge status={member.currentStatus} />
                          {member.statusStartDate && (
                            <small className="mono" style={{ fontSize: "0.75rem" }}>
                              {formatRangeVN(
                                member.statusStartDate,
                                member.statusEndDate,
                              )}
                            </small>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                <details>
                  <summary style={{ cursor: "pointer" }}>
                    <strong style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <Icon name="idCard" size={15} />
                      <span>
                        Xem chi tiết hồ sơ hành chính &amp; lịch sử biến động cư trú của hộ
                      </span>
                    </strong>
                  </summary>
                  <div
                    className="table-scroll"
                    style={{ marginTop: "var(--space-3)" }}
                  >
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
                        {residence.members.map((member) => (
                          <tr key={member.id}>
                            <td>{member.fullName}</td>
                            <td className="mono">
                              {formatDateVN(member.birthDate)}
                            </td>
                            <td className="mono">{member.cccd || "—"}</td>
                            <td>{member.relationship}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {Array.isArray(residence.residencyHistory) &&
                    residence.residencyHistory.length > 0 && (
                      <div style={{ marginTop: "var(--space-5)" }}>
                        <h3>Lịch sử biến động cư trú của hộ</h3>
                        <div className="table-scroll">
                          <table>
                            <thead>
                              <tr>
                                <th>Thành viên</th>
                                <th>Trạng thái</th>
                                <th>Thời gian hiệu lực</th>
                              </tr>
                            </thead>
                            <tbody>
                              {residence.residencyHistory.map((item) => (
                                <tr key={item.id}>
                                  <td>{item.residentName}</td>
                                  <td>
                                    <StatusBadge status={item.status} />
                                  </td>
                                  <td className="mono">
                                    {formatRangeVN(item.startDate, item.endDate)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                </details>
              </div>
            )}
          </div>
        </div>
      )}

      <div id="section-invoices">
        <ResidentBillingPanel />
      </div>

      <FloorSpotlightModal
        floor={spotlightFloor}
        totalBuildingArea={totalBuildingArea}
        canEdit={false}
        onClose={() => setSpotlightFloorKey(null)}
      />
    </section>
  );
}
