import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { Icon } from "../components/ui/Icons.jsx";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";

const areaFormatter = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 2,
});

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

function formatArea(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return areaFormatter.format(num);
}

export default function HomePage() {
  const { user } = useAuth();
  const canEdit = ["ADMIN", "BQT"].includes(user.role);
  const navigate = useNavigate();
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchRoom, setSearchRoom] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [area, setArea] = useState("");
  const [apartments, setApartments] = useState([]);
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
    api("/api/apartments")
      .then((data) => {
        if (active) setApartments(data.apartments || []);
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

  const filteredApartments = searchRoom.trim()
    ? apartments.filter((apt) =>
        String(apt.roomNumber)
          .toLowerCase()
          .includes(searchRoom.trim().toLowerCase()),
      )
    : apartments;

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Danh mục căn hộ</h1>
          <p className="page-subtitle">
            Sổ cái diện tích sàn các căn hộ chung cư BlueMoon. Chọn Nhân khẩu trên
            từng dòng để tra cứu thành viên của phòng tương ứng.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            <Icon name={showAddForm ? "close" : "plus"} size={16} />
            {showAddForm ? "Ẩn biểu mẫu" : "Thêm căn hộ"}
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card featured">
          <span className="kpi-label">Tổng số căn hộ</span>
          <strong className="kpi-value">{apartments.length}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Tổng diện tích sàn</span>
          <strong className="kpi-value">{formatArea(totalArea)} m²</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Diện tích trung bình / căn</span>
          <strong className="kpi-value">{formatArea(averageArea)} m²</strong>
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

      {showAddForm && (
        <form
          className="surface-card"
          onSubmit={onSubmit}
          style={{ marginBottom: "var(--space-5)" }}
        >
          <h2>Thêm căn hộ mới</h2>
          <p className="hint">
            Nhập số phòng và diện tích thực tế (&gt; 0 m²) của căn hộ để quản lý
            nhân khẩu và tính phí.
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
              {busy ? "Đang lưu…" : "Lưu căn hộ"}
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

      <div className="surface-card" style={{ marginBottom: "var(--space-5)" }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <label style={{ flex: 1, minWidth: 220 }}>
            Tìm nhanh theo số phòng
            <input
              type="text"
              value={searchRoom}
              onChange={(e) => setSearchRoom(e.target.value)}
              placeholder="Nhập số phòng cần lọc (vd: 050, 101)"
            />
          </label>
          {searchRoom && (
            <button
              type="button"
              className="secondary"
              onClick={() => setSearchRoom("")}
            >
              Xóa lọc
            </button>
          )}
          <span className="muted" style={{ fontSize: "0.86rem", alignSelf: "center" }}>
            Hiển thị <span className="mono">{filteredApartments.length}</span> /{" "}
            <span className="mono">{apartments.length}</span> căn hộ
          </span>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">
          <p className="muted">Đang tải danh mục căn hộ…</p>
        </div>
      ) : filteredApartments.length === 0 ? (
        <div className="empty-state">
          <Icon name="building" size={24} />
          <p style={{ margin: 0 }}>
            {searchRoom
              ? `Không có căn hộ nào khớp số phòng "${searchRoom}".`
              : "Chưa có căn hộ nào trong danh mục. Chọn Thêm căn hộ để tạo mới."}
          </p>
        </div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th className="num-col" style={{ width: "64px" }}>
                  STT
                </th>
                <th>Số phòng</th>
                <th className="num-col">Diện tích (m²)</th>
                <th className="num-col">Ngày tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredApartments.map((apt, index) => (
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
                      <RoomBadge roomNumber={apt.roomNumber} />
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
                      `${formatArea(apt.area)} m²`
                    )}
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
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
