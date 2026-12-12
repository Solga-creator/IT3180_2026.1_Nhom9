import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { Icon } from "../components/ui/Icons.jsx";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";
import {
  ApartmentBlueprintSvg,
  BuildingTowerVisual,
  FloorSpotlightModal,
  formatAreaNum,
  getUnitTier,
  groupApartmentsByFloor,
  parseFloorInfo,
} from "../components/ui/BuildingVisualizer.jsx";

function formatDate(isoString) {
  if (!isoString) return "—";
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString("vi-VN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return isoString;
  }
}

export default function HomePage() {
  const { user } = useAuth();
  const canEdit = ["ADMIN", "BQT"].includes(user.role);
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState("blueprint");
  const [spotlightFloorKey, setSpotlightFloorKey] = useState(null);
  const [floorFilterKey, setFloorFilterKey] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchRoom, setSearchRoom] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [area, setArea] = useState("");
  const [apartments, setApartments] = useState([]);
  const [residentsList, setResidentsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editRoomNumber, setEditRoomNumber] = useState("");
  const [editArea, setEditArea] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api("/api/apartments"),
      api("/api/residents?includeHistory=false").catch(() => ({ residents: [] })),
    ])
      .then(([aptData, resData]) => {
        if (!active) return;
        setApartments(aptData.apartments || []);
        setResidentsList(resData.residents || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const residentCountsByRoom = useMemo(() => {
    const counts = new Map();
    for (const r of residentsList) {
      if (r.currentStatus === "Chuyển đi") continue;
      const key = String(r.roomNumber || "");
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [residentsList]);

  const floors = useMemo(
    () => groupApartmentsByFloor(apartments),
    [apartments],
  );

  const spotlightFloor = useMemo(
    () => floors.find((f) => f.key === spotlightFloorKey) || null,
    [floors, spotlightFloorKey],
  );

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    const trimmedRoom = String(roomNumber).trim();
    if (!trimmedRoom) {
      setError("Vui lòng nhập số phòng.");
      return;
    }

    const numArea = Number(area);
    if (!Number.isFinite(numArea) || numArea <= 0) {
      setError("Diện tích căn hộ bắt buộc phải là số lớn hơn 0 m².");
      return;
    }

    setBusy(true);
    try {
      const data = await api("/api/apartments", {
        method: "POST",
        body: JSON.stringify({
          roomNumber: trimmedRoom,
          area: numArea,
        }),
      });

      setMessage(
        `Đã lưu căn hộ ${data.apartment.roomNumber} (${data.apartment.area} m²).`,
      );
      setRoomNumber("");
      setArea("");
      setApartments((prev) =>
        [...prev, data.apartment].sort((a, b) =>
          String(a.roomNumber).localeCompare(String(b.roomNumber), "vi", {
            numeric: true,
          }),
        ),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(apt) {
    setConfirmDeleteId(null);
    setEditingId(apt.id);
    setEditRoomNumber(apt.roomNumber);
    setEditArea(String(apt.area));
  }

  async function onSaveEdit(aptId) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await api(`/api/apartments/${aptId}`, {
        method: "PUT",
        body: JSON.stringify({
          roomNumber: editRoomNumber,
          area: Number(editArea),
        }),
      });
      setMessage(
        `Đã cập nhật căn hộ ${data.apartment.roomNumber} (${data.apartment.area} m²).`,
      );
      setEditingId(null);
      setApartments((prev) =>
        prev.map((item) => (item.id === aptId ? data.apartment : item)),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onDeleteApartment(apt) {
    setError("");
    setMessage("");
    setDeletingId(apt.id);
    try {
      await api(`/api/apartments/${apt.id}`, { method: "DELETE" });
      setMessage(`Đã xóa căn hộ ${apt.roomNumber}.`);
      setConfirmDeleteId(null);
      setApartments((prev) => prev.filter((item) => item.id !== apt.id));
    } catch (err) {
      setError(err.message);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  const totalArea = apartments.reduce(
    (sum, apt) => sum + (Number(apt.area) || 0),
    0,
  );
  const averageArea = apartments.length > 0 ? totalArea / apartments.length : 0;
  const occupiedApartments = apartments.filter(
    (apt) => (residentCountsByRoom.get(String(apt.roomNumber)) || 0) > 0,
  ).length;
  const occupancyPct =
    apartments.length > 0
      ? Math.round((occupiedApartments / apartments.length) * 100)
      : 0;
  const totalActiveResidents = Array.from(residentCountsByRoom.values()).reduce(
    (a, b) => a + b,
    0,
  );

  const tierStats = useMemo(() => {
    let compact = 0;
    let standard = 0;
    let corner = 0;
    for (const apt of apartments) {
      const a = Number(apt.area) || 0;
      if (a >= 85) corner += 1;
      else if (a >= 65) standard += 1;
      else compact += 1;
    }
    return { compact, standard, corner };
  }, [apartments]);

  const filteredApartments = apartments.filter((apt) => {
    const matchRoom = searchRoom.trim()
      ? String(apt.roomNumber)
          .toLowerCase()
          .includes(searchRoom.trim().toLowerCase())
      : true;
    const matchFloor = floorFilterKey
      ? parseFloorInfo(apt.roomNumber).key === floorFilterKey
      : true;
    return matchRoom && matchFloor;
  });

  return (
    <section>
      <div className="page-header dom-apt">
        <div>
          <div className="page-header-title-row">
            <span className="domain-icon-box dom-apt">
              <Icon name="building" size={20} />
            </span>
            <div>
              <h1 className="page-title">Không gian tòa nhà &amp; Danh mục căn hộ</h1>
              <p className="page-subtitle">
                Chạm trực tiếp vào từng tầng trên mô hình tòa nhà để mở mặt cắt căn hộ,
                hoặc chuyển đổi giữa mặt bằng trực quan và bảng sổ cái diện tích.
              </p>
            </div>
          </div>
        </div>
        <div className="page-actions">
          <div className="segmented-toggle" role="group" aria-label="Chế độ hiển thị căn hộ">
            <button
              type="button"
              className={viewMode === "blueprint" ? "active" : ""}
              onClick={() => setViewMode("blueprint")}
            >
              <Icon name="grid" size={15} />
              <span>Mặt bằng căn hộ</span>
            </button>
            <button
              type="button"
              className={viewMode === "table" ? "active" : ""}
              onClick={() => setViewMode("table")}
            >
              <Icon name="list" size={15} />
              <span>Bảng sổ cái</span>
            </button>
          </div>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            <Icon name={showAddForm ? "close" : "plus"} size={16} />
            <span>{showAddForm ? "Ẩn biểu mẫu" : "Thêm căn hộ"}</span>
          </button>
        </div>
      </div>

      {/* Visual KPI Analytics Strip */}
      <div className="kpi-grid">
        <div className="kpi-card featured">
          <div className="kpi-card-top">
            <span className="kpi-label">Tổng số căn hộ</span>
            <Icon name="building" size={18} />
          </div>
          <strong className="kpi-value">{apartments.length}</strong>
          <small>{floors.length} tầng kiến trúc đang vận hành</small>
        </div>

        <div className="kpi-card dom-apt">
          <div className="kpi-card-top">
            <span className="kpi-label">Tổng diện tích sàn (GFA)</span>
            <span className="domain-icon-box dom-apt" style={{ width: 30, height: 30, borderRadius: 8 }}>
              <Icon name="floorPlan" size={15} />
            </span>
          </div>
          <strong className="kpi-value">{formatAreaNum(totalArea)} m²</strong>
          <small>Trung bình {formatAreaNum(averageArea)} m² / căn</small>
        </div>

        <div className="kpi-card dom-res">
          <div className="kpi-card-top">
            <span className="kpi-label">Tỷ lệ lấp đầy cư trú</span>
            <span className="domain-icon-box dom-res" style={{ width: 30, height: 30, borderRadius: 8 }}>
              <Icon name="users" size={15} />
            </span>
          </div>
          <strong className="kpi-value">{occupancyPct}%</strong>
          <small>
            {occupiedApartments}/{apartments.length} căn · {totalActiveResidents} nhân khẩu
          </small>
        </div>

        <div className="kpi-card dom-bill">
          <div className="kpi-card-top">
            <span className="kpi-label">Cơ cấu loại căn hộ</span>
            <span className="domain-icon-box dom-bill" style={{ width: 30, height: 30, borderRadius: 8 }}>
              <Icon name="layers" size={15} />
            </span>
          </div>
          <strong className="kpi-value" style={{ fontSize: "1.08rem" }}>
            {tierStats.compact} · {tierStats.standard} · {tierStats.corner}
          </strong>
          <small>1PN (&lt;65m²) · 2PN (65–85m²) · 3PN (&gt;85m²)</small>
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="ok" role="status">
          {message}
        </p>
      )}

      {/* Side-by-Side Layout: Interactive Whole-Building Visualizer + Apartment Explorer */}
      <div className="side-by-side">
        <aside className="sticky-visual-col" style={{ display: "grid", gap: "var(--space-4)" }}>
          <BuildingTowerVisual
            apartments={apartments}
            selectedFloorKey={spotlightFloorKey || floorFilterKey}
            residentCountsByRoom={residentCountsByRoom}
            onSelectFloor={(floor) => setSpotlightFloorKey(floor.key)}
            title="Tòa nhà BlueMoon SE09"
            subtitle="Rê chuột để chiếu sáng tầng · Nhấp vào tầng để mở popup mặt cắt & phân tích"
          />

          {/* Concise Floor Analytics Card */}
          {apartments.length > 0 && (
            <div className="surface-card dom-apt">
              <div
                className="row-actions"
                style={{ justifyContent: "space-between", marginBottom: "10px" }}
              >
                <div className="row-actions" style={{ gap: "8px" }}>
                  <span className="domain-icon-box dom-apt" style={{ width: 30, height: 30 }}>
                    <Icon name="chart" size={15} />
                  </span>
                  <h3 style={{ margin: 0 }}>Tỷ trọng diện tích theo tầng</h3>
                </div>
                {floorFilterKey && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => setFloorFilterKey("")}
                  >
                    Tất cả tầng
                  </button>
                )}
              </div>

              <div style={{ display: "grid", gap: "10px" }}>
                {floors.map((fl) => {
                  const pct =
                    totalArea > 0
                      ? Math.round((fl.totalArea / totalArea) * 100)
                      : 0;
                  const active = floorFilterKey === fl.key;
                  return (
                    <div
                      key={fl.key}
                      style={{ cursor: "pointer" }}
                      onClick={() =>
                        setFloorFilterKey((curr) =>
                          curr === fl.key ? "" : fl.key,
                        )
                      }
                    >
                      <div
                        className="row-actions"
                        style={{
                          justifyContent: "space-between",
                          fontSize: "0.82rem",
                          marginBottom: "4px",
                        }}
                      >
                        <strong
                          style={{
                            color: active ? "var(--dom-apt)" : "var(--text-primary)",
                          }}
                        >
                          {fl.label} ({fl.apartments.length} căn)
                        </strong>
                        <span className="mono muted">
                          {formatAreaNum(fl.totalArea)} m² · {pct}%
                        </span>
                      </div>
                      <div className="analytics-meter-track" style={{ height: 8 }}>
                        <div
                          className="analytics-meter-fill"
                          style={{
                            width: `${Math.max(pct, 6)}%`,
                            background: active
                              ? "linear-gradient(90deg, #0d9488, #f59e0b)"
                              : "linear-gradient(90deg, #0d9488, #0284c7)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <small style={{ marginTop: "10px" }}>
                Nhấp vào thanh tầng ở trên để lọc nhanh danh sách bên phải, hoặc nhấp mô hình tòa nhà để mở popup chi tiết.
              </small>
            </div>
          )}
        </aside>

        <div style={{ display: "grid", gap: "var(--space-4)", minWidth: 0 }}>
          {showAddForm && (
            <form className="surface-card dom-apt" onSubmit={onSubmit}>
              <div className="row-actions" style={{ marginBottom: "6px" }}>
                <span className="domain-icon-box dom-apt" style={{ width: 32, height: 32 }}>
                  <Icon name="plus" size={16} />
                </span>
                <h2 style={{ margin: 0 }}>Thêm căn hộ mới vào tòa nhà</h2>
              </div>
              <p className="hint">
                Nhập mã số phòng (hệ thống tự động nhận diện tầng kiến trúc) và diện tích thực tế (&gt; 0 m²).
              </p>
              <div className="two-col">
                <label>
                  Số phòng
                  <input
                    type="text"
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="Ví dụ: 050, 101, 12A04"
                    required
                    autoComplete="off"
                  />
                </label>

                <label>
                  Diện tích (m²)
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Ví dụ: 60"
                    required
                  />
                </label>
              </div>

              <div className="row-actions" style={{ marginTop: "var(--space-2)" }}>
                <button type="submit" disabled={busy}>
                  <Icon name="check" size={16} />
                  <span>{busy ? "Đang lưu…" : "Lưu căn hộ"}</span>
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setShowAddForm(false)}
                >
                  Đóng
                </button>
              </div>
            </form>
          )}

          {/* Filter & Quick Floor Bar */}
          <div className="surface-card">
            <div className="toolbar" style={{ marginBottom: 0 }}>
              <label style={{ flex: 1, minWidth: 210 }}>
                Tìm nhanh theo số phòng
                <input
                  type="text"
                  value={searchRoom}
                  onChange={(e) => setSearchRoom(e.target.value)}
                  placeholder="Nhập số phòng cần lọc (vd: 050, 101)"
                />
              </label>

              <label style={{ minWidth: 150 }}>
                Tầng kiến trúc
                <select
                  value={floorFilterKey}
                  onChange={(e) => setFloorFilterKey(e.target.value)}
                >
                  <option value="">Tất cả các tầng</option>
                  {floors.map((fl) => (
                    <option key={fl.key} value={fl.key}>
                      {fl.label} ({fl.apartments.length} căn)
                    </option>
                  ))}
                </select>
              </label>

              {(searchRoom || floorFilterKey) && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setSearchRoom("");
                    setFloorFilterKey("");
                  }}
                >
                  Xóa lọc
                </button>
              )}

              <span
                className="muted"
                style={{ fontSize: "0.85rem", alignSelf: "center" }}
              >
                Hiển thị <strong className="mono">{filteredApartments.length}</strong> /{" "}
                <span className="mono">{apartments.length}</span> căn
              </span>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">
              <p className="muted">Đang tải mô hình &amp; danh mục căn hộ…</p>
            </div>
          ) : filteredApartments.length === 0 ? (
            <div className="empty-state">
              <Icon name="building" size={24} />
              <p style={{ margin: 0 }}>
                {searchRoom || floorFilterKey
                  ? "Không có căn hộ nào khớp bộ lọc hiện tại."
                  : "Chưa có căn hộ nào trong danh mục. Chọn Thêm căn hộ để tạo mới."}
              </p>
            </div>
          ) : viewMode === "blueprint" ? (
            <div className="blueprint-grid">
              {filteredApartments.map((apt) => {
                const floorInfo = parseFloorInfo(apt.roomNumber);
                const tier = getUnitTier(apt.area);
                const memberCount =
                  residentCountsByRoom.get(String(apt.roomNumber)) || 0;
                const isEditing = editingId === apt.id;
                const isConfirmDelete = confirmDeleteId === apt.id;

                return (
                  <article key={apt.id} className="apt-blueprint-card dom-apt">
                    <div
                      className="row-actions"
                      style={{ justifyContent: "space-between" }}
                    >
                      <div className="row-actions" style={{ gap: "6px" }}>
                        <RoomBadge roomNumber={apt.roomNumber} />
                        <span className="domain-pill dom-apt">{floorInfo.label}</span>
                      </div>
                      <span
                        className={`status-badge tone-${memberCount > 0 ? "positive" : "neutral"}`}
                      >
                        <span className="status-dot" />
                        {memberCount > 0 ? `${memberCount} nhân khẩu` : "Trống"}
                      </span>
                    </div>

                    <ApartmentBlueprintSvg area={apt.area} />

                    {isEditing ? (
                      <div style={{ display: "grid", gap: "8px" }}>
                        <label style={{ margin: 0 }}>
                          Số phòng
                          <input
                            value={editRoomNumber}
                            onChange={(e) => setEditRoomNumber(e.target.value)}
                            aria-label="Số phòng"
                          />
                        </label>
                        <label style={{ margin: 0 }}>
                          Diện tích (m²)
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            value={editArea}
                            onChange={(e) => setEditArea(e.target.value)}
                            aria-label="Diện tích"
                          />
                        </label>
                        <div className="row-actions">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onSaveEdit(apt.id)}
                          >
                            Lưu
                          </button>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => setEditingId(null)}
                          >
                            Hủy
                          </button>
                        </div>
                      </div>
                    ) : isConfirmDelete ? (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="danger"
                          disabled={deletingId === apt.id}
                          onClick={() => onDeleteApartment(apt)}
                        >
                          {deletingId === apt.id ? "Đang xóa…" : "Xác nhận xóa"}
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <>
                        <div
                          className="row-actions"
                          style={{
                            justifyContent: "space-between",
                            fontSize: "0.83rem",
                          }}
                        >
                          <span className="muted">{tier.label}</span>
                          <span className="mono muted">
                            Tạo: {formatDate(apt.createdAt)}
                          </span>
                        </div>

                        <div className="row-actions" style={{ marginTop: "auto" }}>
                          <button
                            type="button"
                            className="link"
                            onClick={() =>
                              navigate(
                                `/residents?apartmentId=${apt.id}&room=${encodeURIComponent(apt.roomNumber)}`,
                              )
                            }
                          >
                            <Icon name="users" size={14} />
                            <span>Nhân khẩu</span>
                          </button>
                          <button
                            type="button"
                            className="link"
                            disabled={!canEdit}
                            onClick={() => startEdit(apt)}
                          >
                            <Icon name="edit" size={14} />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            className="danger"
                            style={{ minHeight: 34, padding: "0 10px", fontSize: "0.82rem" }}
                            disabled={!canEdit}
                            onClick={() => setConfirmDeleteId(apt.id)}
                          >
                            <Icon name="trash" size={14} />
                            <span>Xóa</span>
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th className="num-col" style={{ width: "56px" }}>
                      STT
                    </th>
                    <th>Số phòng / Tầng</th>
                    <th className="num-col">Diện tích (m²)</th>
                    <th>Nhân khẩu</th>
                    <th className="num-col">Ngày tạo</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApartments.map((apt, index) => {
                    const fl = parseFloorInfo(apt.roomNumber);
                    const count =
                      residentCountsByRoom.get(String(apt.roomNumber)) || 0;
                    return (
                      <tr key={apt.id}>
                        <td className="num-col muted">{index + 1}</td>
                        <td>
                          {editingId === apt.id ? (
                            <input
                              value={editRoomNumber}
                              onChange={(e) => setEditRoomNumber(e.target.value)}
                              aria-label="Số phòng"
                            />
                          ) : (
                            <span className="row-actions">
                              <RoomBadge roomNumber={apt.roomNumber} />
                              <small className="mono">{fl.label}</small>
                            </span>
                          )}
                        </td>
                        <td className="num-col">
                          {editingId === apt.id ? (
                            <input
                              type="number"
                              step="any"
                              min="0.01"
                              value={editArea}
                              onChange={(e) => setEditArea(e.target.value)}
                              aria-label="Diện tích"
                            />
                          ) : (
                            `${formatAreaNum(apt.area)} m²`
                          )}
                        </td>
                        <td>
                          <span
                            className={`status-badge tone-${count > 0 ? "positive" : "neutral"}`}
                          >
                            <span className="status-dot" />
                            {count > 0 ? `${count} người` : "Trống"}
                          </span>
                        </td>
                        <td className="num-col muted">{formatDate(apt.createdAt)}</td>
                        <td>
                          {editingId === apt.id ? (
                            <span className="row-actions">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => onSaveEdit(apt.id)}
                              >
                                Lưu
                              </button>
                              <button
                                type="button"
                                className="secondary"
                                onClick={() => setEditingId(null)}
                              >
                                Hủy
                              </button>
                            </span>
                          ) : confirmDeleteId === apt.id ? (
                            <span className="row-actions">
                              <button
                                type="button"
                                className="danger"
                                disabled={deletingId === apt.id}
                                onClick={() => onDeleteApartment(apt)}
                              >
                                {deletingId === apt.id ? "Đang xóa…" : "Xác nhận xóa"}
                              </button>
                              <button
                                type="button"
                                className="secondary"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Hủy
                              </button>
                            </span>
                          ) : (
                            <span className="row-actions">
                              <button
                                type="button"
                                className="link"
                                onClick={() =>
                                  navigate(
                                    `/residents?apartmentId=${apt.id}&room=${encodeURIComponent(apt.roomNumber)}`,
                                  )
                                }
                              >
                                <Icon name="users" size={15} />
                                Nhân khẩu
                              </button>
                              <button
                                type="button"
                                className="link"
                                disabled={!canEdit}
                                onClick={() => startEdit(apt)}
                              >
                                <Icon name="edit" size={15} />
                                Sửa
                              </button>
                              <button
                                type="button"
                                className="danger"
                                disabled={!canEdit}
                                onClick={() => setConfirmDeleteId(apt.id)}
                              >
                                <Icon name="trash" size={15} />
                                Xóa
                              </button>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Floor Spotlight Pop-up with Highlighting Effect */}
      <FloorSpotlightModal
        floor={spotlightFloor}
        totalBuildingArea={totalArea}
        residentCountsByRoom={residentCountsByRoom}
        canEdit={canEdit}
        onClose={() => setSpotlightFloorKey(null)}
        onNavigateResidents={(apt) =>
          navigate(
            `/residents?apartmentId=${apt.id}&room=${encodeURIComponent(apt.roomNumber)}`,
          )
        }
        onNavigateBilling={(apt) =>
          navigate(`/billing?search=${encodeURIComponent(apt.roomNumber)}`)
        }
        onEditApartment={(apt) => {
          startEdit(apt);
        }}
      />
    </section>
  );
}
