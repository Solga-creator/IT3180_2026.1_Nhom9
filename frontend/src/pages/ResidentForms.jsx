import { getBusinessDate } from "../../../shared/businessDate.mjs";

const RELATIONSHIPS = [
  "Chủ hộ",
  "Vợ/chồng",
  "Con",
  "Cha/mẹ",
  "Anh/chị/em",
  "Khác",
];

const RESIDENCY_STATUSES = [
  "Thường trú",
  "Tạm trú",
  "Tạm vắng",
  "Chuyển đến",
  "Chuyển đi",
];

function getResidencyTone(status) {
  if (status === "Thường trú") return "positive";
  if (status === "Tạm trú" || status === "Chuyển đến") return "info";
  if (status === "Tạm vắng") return "warning";
  return "neutral";
}

export function AddResidentForm({
  apartments,
  apartmentId,
  onApartmentChange,
  fullName,
  setFullName,
  nameInputRef,
  birthDate,
  setBirthDate,
  cccd,
  setCccd,
  relationship,
  setRelationship,
  hasHeadForSelectedApartment,
  submitting = false,
  busy,
  loading,
  onSubmit,
  onClose,
}) {
  const isSubmitting = Boolean(submitting);
  return (
    <form
      className="surface-card"
      onSubmit={onSubmit}
      style={{ marginBottom: "var(--space-5)" }}
    >
      <h2>Thêm chủ hộ hoặc nhân khẩu</h2>
      <p className="hint">
        {hasHeadForSelectedApartment
          ? "Căn hộ này đã có Chủ hộ. Hệ thống đã chọn sẵn quan hệ thành viên để bạn nhập tiếp nhanh."
          : "Căn hộ chưa có Chủ hộ thì cần thêm Chủ hộ trước tiên."}
      </p>
      <div className="two-col">
        <label>
          Căn hộ
          <select
            required
            disabled={isSubmitting}
            value={apartmentId}
            onChange={(event) => onApartmentChange(event.target.value)}
          >
            <option value="">Chọn căn hộ</option>
            {apartments.map((apartment) => (
              <option key={apartment.id} value={apartment.id}>
                Phòng {apartment.roomNumber} ({apartment.area} m²)
              </option>
            ))}
          </select>
        </label>
        <label>
          Quan hệ với chủ hộ
          <select
            required
            disabled={isSubmitting}
            value={relationship}
            onChange={(event) => setRelationship(event.target.value)}
          >
            {RELATIONSHIPS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          Họ và tên
          <input
            ref={nameInputRef}
            required
            disabled={isSubmitting}
            minLength={2}
            maxLength={120}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Nhập họ và tên nhân khẩu"
          />
        </label>
        <label>
          Ngày sinh
          <input
            type="date"
            required
            disabled={isSubmitting}
            max={getBusinessDate()}
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
          />
        </label>
        <label>
          Số CCCD/CMND (tùy chọn cho trẻ em, 9 hoặc 12 chữ số)
          <input
            disabled={isSubmitting}
            value={cccd}
            onChange={(event) => setCccd(event.target.value)}
            placeholder="Ví dụ: 001206012345"
            maxLength={20}
          />
        </label>
      </div>
      <div className="row-actions" style={{ marginTop: "var(--space-4)" }}>
        <button
          type="submit"
          disabled={isSubmitting || Boolean(busy) || apartments.length === 0}
        >
          {isSubmitting ? "Đang lưu…" : "Lưu & Nhập tiếp"}
        </button>
        {onClose && (
          <button
            type="button"
            className="secondary"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Đóng
          </button>
        )}
      </div>
      {apartments.length === 0 && !loading && (
        <p className="hint" style={{ marginTop: "var(--space-2)" }}>
          Cần lưu căn hộ trước khi thêm chủ hộ.
        </p>
      )}
    </form>
  );
}

export function ResidencyStatusForm({
  resident,
  residencyStatus,
  setResidencyStatus,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  busy,
  error,
  onSubmit,
  onCancel,
}) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="residency-modal-title"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) onCancel();
      }}
    >
      <form className="modal-card" onSubmit={onSubmit}>
        <div className="modal-heading">
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
            <h2 id="residency-modal-title" style={{ margin: 0 }}>
              Đổi cư trú: {resident.fullName}
            </h2>
            <span className="room-badge">{resident.roomNumber}</span>
          </div>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="hint" style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
          <span>Trạng thái hiện tại:</span>
          <span className={`status-badge tone-${getResidencyTone(resident.currentStatus)}`}>
            <span className="status-dot" aria-hidden="true" />
            <span>{resident.currentStatus}</span>
          </span>
        </p>
        <p className="hint">
          Ngày bắt đầu đã được điền sẵn hôm nay; sự kiện tương lai hoặc đã qua sẽ tự tính theo ngày hiệu lực.
        </p>
        <label>
          Trạng thái mới
          <select
            value={residencyStatus}
            disabled={busy}
            onChange={(event) => setResidencyStatus(event.target.value)}
          >
            {RESIDENCY_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <div className="two-col">
          <label>
            Ngày bắt đầu hiệu lực
            <input
              type="date"
              required
              disabled={busy}
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>
          <label>
            Ngày kết thúc (tùy chọn)
            <input
              type="date"
              min={startDate || undefined}
              disabled={busy}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>
        </div>
        <div className="row-actions" style={{ marginTop: "var(--space-5)" }}>
          <button type="submit" disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu thay đổi"}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={onCancel}
          >
            Hủy
          </button>
        </div>
      </form>
    </div>
  );
}
