import { useState } from "react";
import { api } from "../../services/api.js";
import { formatRole } from "../../utils/format.js";
import { StatusBadge } from "../ui/StatusBadge.jsx";
import { Modal, Feedback } from "./FinancialUI.jsx";

export default function StaffRoleEditor({ account, currentUserId, onSaved }) {
  const [role, setRole] = useState(account.role);
  const [prevAccountRole, setPrevAccountRole] = useState(account.role);
  if (prevAccountRole !== account.role) {
    setPrevAccountRole(account.role);
    setRole(account.role);
  }
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (account.id === currentUserId) {
    return <StatusBadge status={account.role} />;
  }

  return (
    <div className="row-actions">
      <select
        aria-label={`Vai trò ${account.username}`}
        value={role}
        disabled={busy}
        onChange={(e) => setRole(e.target.value)}
        style={{ width: "auto", minWidth: 150, minHeight: 36 }}
      >
        {["BQT", "ACCOUNTANT", "TREASURER", "ADMIN"].map((v) => (
          <option key={v} value={v}>
            {formatRole(v)}
          </option>
        ))}
      </select>
      {role !== account.role && (
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={() => {
            setError("");
            setConfirm(true);
          }}
        >
          Lưu quyền
        </button>
      )}
      {confirm && (
        <Modal
          title="Xác nhận đổi vai trò"
          busy={busy}
          onClose={() => {
            setError("");
            setConfirm(false);
          }}
        >
          <Feedback error={error} />
          <p>
            Đổi tài khoản <strong className="mono">{account.username}</strong> từ{" "}
            <StatusBadge status={account.role} /> sang{" "}
            <StatusBadge status={role} />. Các phiên đăng nhập cũ sẽ bị thu hồi.
          </p>
          <div className="row-actions" style={{ marginTop: "var(--space-4)" }}>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await api(`/api/accounts/${account.id}/role`, {
                    method: "PATCH",
                    body: JSON.stringify({ role }),
                  });
                  await onSaved();
                  setConfirm(false);
                } catch (err) {
                  setError(err.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Đang lưu…" : "Xác nhận đổi quyền"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                setError("");
                setConfirm(false);
              }}
            >
              Hủy
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
