import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { Icon } from "../components/ui/Icons.jsx";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";
import { Donut, PageHeader } from "../components/ui/Visuals.jsx";
import {
  BuildingElevation,
  FloorPlan,
  UnitLegend,
} from "../components/ui/BuildingVisualizer.jsx";
import {
  buildElevationFloors,
  formatAreaNum,
  getUnitTier,
  parseFloorInfo,
} from "../utils/buildingHelpers.js";
import { summarizeRooms, unitToneFor } from "../utils/occupancy.js";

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
  const [params, setParams] = useSearchParams();

  const [viewMode, setViewMode] = useState("plan");
  const [selectedFloorKey, setSelectedFloorKey] = useState(params.get("floor") || "");
  const [selectedRoom, setSelectedRoom] = useState("");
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

  const roomStats = useMemo(() => summarizeRooms(residentsList), [residentsList]);
  const floors = useMemo(() => buildElevationFloors(apartments), [apartments]);
  const defaultFloor =
    floors.reduce(
      (best, f) => (f.apartments.length > (best?.apartments.length || 0) ? f : best),
      null,
    ) || floors[0];
  const selectedFloor =
    floors.find((f) => f.key === selectedFloorKey) || defaultFloor || null;
  const selectedApt =
    selectedFloor?.apartments.find((a) => a.roomNumber === selectedRoom) || null;

  function selectFloor(floor) {
    setSelectedFloorKey(floor.key);
    setSelectedRoom("");
    setEditingId(null);
    setConfirmDeleteId(null);
    const next = new URLSearchParams(params);
    next.set("floor", floor.key);
    setParams(next, { replace: true });
  }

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
      setSelectedFloorKey(parseFloorInfo(data.apartment.roomNumber).key);
      setSelectedRoom(data.apartment.roomNumber);
      setShowAddForm(false);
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
      setResidentsList((prev) =>
        prev.map((r) =>
          Number(r.apartmentId) === Number(aptId)
            ? { ...r, roomNumber: data.apartment.roomNumber }
            : r,
        ),
      );
      setSelectedFloorKey(parseFloorInfo(data.apartment.roomNumber).key);
      if (selectedRoom) setSelectedRoom(data.apartment.roomNumber);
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
      setSelectedRoom("");
      setApartments((prev) => prev.filter((item) => item.id !== apt.id));
    } catch (err) {
      setError(err.message);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  const totalArea = apartments.reduce((sum, apt) => sum + (Number(apt.area) || 0), 0);
  const occupiedCount = apartments.filter(
    (apt) => unitToneFor(roomStats, apt.roomNumber) !== "vacant",
  ).length;
  const occupancyPct = apartments.length
    ? Math.round((occupiedCount / apartments.length) * 100)
    : 0;

  const floorUnits = (selectedFloor?.apartments || []).map((apt) => ({
    apt,
    tone: unitToneFor(roomStats, apt.roomNumber),
    people: roomStats.get(String(apt.roomNumber))?.people || 0,
  }));
  const floorOccupied = floorUnits.filter((u) => u.tone !== "vacant").length;
  const floorPeople = floorUnits.reduce((s, u) => s + u.people, 0);
  const floorPct = floorUnits.length ? Math.round((floorOccupied / floorUnits.length) * 100) : 0;
  const floorAreaShare = totalArea > 0 ? Math.round(((selectedFloor?.totalArea || 0) / totalArea) * 100) : 0;

  const filteredApartments = apartments.filter((apt) =>
    searchRoom.trim()
      ? String(apt.roomNumber).toLowerCase().includes(searchRoom.trim().toLowerCase())
      : true,
  );

  function renderUnitActions(apt, compact = false) {
    if (editingId === apt.id) {
      return (
        <form
          className="row-actions unit-edit"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveEdit(apt.id);
          }}
        >
          <input
            value={editRoomNumber}
            onChange={(e) => setEditRoomNumber(e.target.value)}
            aria-label="Số phòng"
            style={{ width: 110 }}
          />
          <input
            type="number"
            step="any"
            min="0.01"
            value={editArea}
            onChange={(e) => setEditArea(e.target.value)}
            aria-label="Diện tích (m²)"
            style={{ width: 110 }}
          />
          <button type="submit" className="sm" disabled={busy}>
            Lưu
          </button>
          <button type="button" className="secondary sm" onClick={() => setEditingId(null)}>
            Hủy
          </button>
        </form>
      );
    }
    if (confirmDeleteId === apt.id) {
      return (
        <span className="row-actions">
          <span className="hint" style={{ margin: 0 }}>Xoá căn {apt.roomNumber}?</span>
          <button
            type="button"
            className="danger sm"
            disabled={deletingId === apt.id}
            onClick={() => onDeleteApartment(apt)}
          >
            {deletingId === apt.id ? "Đang xóa…" : "Xác nhận xóa"}
          </button>
          <button type="button" className="secondary sm" onClick={() => setConfirmDeleteId(null)}>
            Hủy
          </button>
        </span>
      );
    }
    return (
      <span className={`unit-action-bar${compact ? " is-compact" : ""}`}>
        <button
          type="button"
          className={compact ? "secondary sm" : "sm"}
          onClick={() =>
            navigate(`/residents?apartmentId=${apt.id}&room=${encodeURIComponent(apt.roomNumber)}`)
          }
        >
          <Icon name="users" size={14} />
          <span>{compact ? "Hộ" : "Hộ & nhân khẩu"}</span>
        </button>
        <span className="icon-cluster" role="group" aria-label="Thao tác khác">
          <button
            type="button"
            className="ghost icon-only sm"
            title="Bảng thu"
            aria-label="Xem bảng thu"
            onClick={() => navigate(`/billing?search=${encodeURIComponent(apt.roomNumber)}`)}
          >
            <Icon name="invoice" size={15} />
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                className="ghost icon-only sm"
                title="Sửa căn hộ"
                aria-label="Sửa căn hộ"
                onClick={() => startEdit(apt)}
              >
                <Icon name="edit" size={15} />
              </button>
              <button
                type="button"
                className="ghost icon-only sm danger-text"
                title="Xoá căn hộ"
                aria-label="Xoá căn hộ"
                onClick={() => setConfirmDeleteId(apt.id)}
              >
                <Icon name="trash" size={15} />
              </button>
            </>
          )}
        </span>
      </span>
    );
  }

  return (
    <section>
      <PageHeader
        title="Quản lý Căn hộ · BlueMoon Tower"
        subtitle={`${apartments.length} căn hộ · ${formatAreaNum(totalArea)} m² sàn · ${occupancyPct}% có người ở`}
        actions={
          <>
            <div className="segmented" role="group" aria-label="Chế độ hiển thị">
              <button
                type="button"
                className={viewMode === "plan" ? "active" : ""}
                onClick={() => setViewMode("plan")}
              >
                <Icon name="building" size={15} />
                <span>Mặt cắt</span>
              </button>
              <button
                type="button"
                className={viewMode === "list" ? "active" : ""}
                onClick={() => setViewMode("list")}
              >
                <Icon name="list" size={15} />
                <span>Danh sách</span>
              </button>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setShowAddForm(true);
                }}
              >
                <Icon name="plus" size={16} />
                <span>Thêm căn hộ</span>
              </button>
            )}
          </>
        }
      />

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

      {loading ? (
        <p className="muted">Đang tải dữ liệu toà nhà…</p>
      ) : apartments.length === 0 ? (
        <div className="empty-state">
          <Icon name="building" size={28} />
          <strong>Toà nhà chưa có căn hộ nào</strong>
          <span>Thêm căn hộ đầu tiên để dựng mặt cắt toà nhà.</span>
        </div>
      ) : viewMode === "plan" ? (
        <div className="split narrow-left">
          <div className="elevation-card">
            <BuildingElevation
              floors={floors}
              selectedKey={selectedFloor?.key}
              onSelect={selectFloor}
              getUnitTone={(apt) => unitToneFor(roomStats, apt.roomNumber)}
            />
            <UnitLegend />
          </div>

          {selectedFloor && (
            <div className="card floor-panel" key={selectedFloor.key}>
              <h2 className="card-title" style={{ marginBottom: "var(--space-4)" }}>
                {selectedFloor.label} · Sơ đồ mặt bằng &amp; Phân tích
              </h2>
              <div className="floor-stats">
                <div className="tile floor-stat">
                  <Donut value={floorPct} size={50} stroke={7} />
                  <div>
                    <strong>{floorPct}% Lấp đầy</strong>
                    <small>
                      ({floorOccupied}/{floorUnits.length} căn hộ)
                    </small>
                  </div>
                </div>
                <div className="tile floor-stat column">
                  <strong>{formatAreaNum(selectedFloor.totalArea)} m² tổng sàn</strong>
                  <div className="meter" title={`${floorAreaShare}% diện tích toà nhà`}>
                    <span style={{ width: `${floorAreaShare}%` }} />
                  </div>
                  <small>{floorAreaShare}% diện tích toàn toà nhà</small>
                </div>
                <div className="tile floor-stat column">
                  <span className="chip soft tone-chip-positive">
                    <Icon name="users" size={13} />
                    {floorPeople} cư dân
                  </span>
                  <small>
                    {floorUnits.length
                      ? `Trung bình ${(floorPeople / floorUnits.length).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} người/căn`
                      : "Chưa có căn hộ"}
                  </small>
                </div>
              </div>

              <FloorPlan
                units={floorUnits}
                selectedRoom={selectedRoom}
                onSelectUnit={(apt) => {
                  setSelectedRoom((cur) => (cur === apt.roomNumber ? "" : apt.roomNumber));
                  setEditingId(null);
                  setConfirmDeleteId(null);
                }}
              />

              {selectedApt ? (
                <div className="unit-strip">
                  <div className="row-actions" style={{ gap: 12 }}>
                    <RoomBadge roomNumber={selectedApt.roomNumber} />
                    <div>
                      <strong>
                        {formatAreaNum(selectedApt.area)} m² · {getUnitTier(selectedApt.area).label}
                      </strong>
                      <small>
                        {roomStats.get(String(selectedApt.roomNumber))?.people || 0} nhân khẩu đang cư trú
                      </small>
                    </div>
                  </div>
                  {renderUnitActions(selectedApt)}
                </div>
              ) : (
                <p className="hint" style={{ margin: "var(--space-3) 0 0", textAlign: "center" }}>
                  Chọn một căn trên mặt bằng để xem hộ, bảng thu hoặc chỉnh sửa.
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Danh mục căn hộ</h2>
              <p className="card-sub">{filteredApartments.length} căn phù hợp</p>
            </div>
            <label className="search-field" style={{ maxWidth: 280 }}>
              <span className="sr-only">Tìm số phòng</span>
              <Icon name="search" size={16} />
              <input
                type="search"
                value={searchRoom}
                onChange={(e) => setSearchRoom(e.target.value)}
                placeholder="Tìm số phòng…"
              />
            </label>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Căn hộ</th>
                  <th>Tầng</th>
                  <th className="num-col">Diện tích</th>
                  <th>Loại căn</th>
                  <th>Nhân khẩu</th>
                  <th className="num-col">Ngày tạo</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredApartments.map((apt) => {
                  const tone = unitToneFor(roomStats, apt.roomNumber);
                  const people = roomStats.get(String(apt.roomNumber))?.people || 0;
                  return (
                    <tr key={apt.id}>
                      <td>
                        <RoomBadge roomNumber={apt.roomNumber} />
                      </td>
                      <td className="muted">{parseFloorInfo(apt.roomNumber).label}</td>
                      <td className="num-col">{formatAreaNum(apt.area)} m²</td>
                      <td className="muted">{getUnitTier(apt.area).label}</td>
                      <td>
                        <span
                          className={`status-badge tone-${tone === "occupied" ? "positive" : tone === "temp" ? "warning" : "neutral"}`}
                        >
                          <span className="status-dot" />
                          {people > 0 ? `${people} người` : "Trống"}
                        </span>
                      </td>
                      <td className="num-col muted">{formatDate(apt.createdAt)}</td>
                      <td>{renderUnitActions(apt, true)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAddForm && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-apartment-title"
          onKeyDown={(e) => {
            if (e.key === "Escape" && !busy) setShowAddForm(false);
          }}
        >
          <form className="modal-card" onSubmit={onSubmit}>
            <div className="modal-heading">
              <h2 id="add-apartment-title">Thêm căn hộ mới</h2>
              <button
                type="button"
                className="ghost icon-only"
                aria-label="Đóng"
                onClick={() => setShowAddForm(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="two-col">
              <label>
                Số phòng
                <input
                  required
                  autoFocus
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  placeholder="Ví dụ: 1201 hoặc 12A04"
                  maxLength={50}
                />
              </label>
              <label>
                Diện tích (m²)
                <input
                  required
                  type="number"
                  step="any"
                  min="0.01"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Ví dụ: 68"
                />
              </label>
            </div>
            <p className="hint">
              Tầng được suy ra từ số phòng: 1201 → Tầng 12, 12A04 → Tầng 12A.
            </p>
            <div className="row-actions">
              <button type="submit" disabled={busy}>
                {busy ? "Đang lưu…" : "Lưu căn hộ"}
              </button>
              <button type="button" className="secondary" onClick={() => setShowAddForm(false)}>
                Đóng
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
