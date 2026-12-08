import { useState } from "react";
import { api } from "../../services/api.js";
import { formatRole } from "../../utils/format.js";
import { Modal, Feedback } from "./FinancialUI.jsx";
export default function StaffRoleEditor({ account, currentUserId, onSaved }) {
  const [role, setRole] = useState(account.role),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <>
      <select
        aria-label={`Vai trò ${account.username}`}
        value={role}
        disabled={busy || account.id === currentUserId}
        onChange={(e) => setRole(e.target.value)}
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
          onClick={() => setConfirm(true)}
        >
          Lưu quyền
        </button>
      )}
      {confirm && (
        <Modal
          title="Xác nhận đổi vai trò"
          busy={busy}
          onClose={() => setConfirm(false)}
        >
          <Feedback error={error} />
          <p>
            Đổi <strong>{account.username}</strong> từ{" "}
            {formatRole(account.role)} sang <strong>{formatRole(role)}</strong>?
            Các phiên cũ sẽ bị thu hồi.
          </p>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await api(`/api/accounts/${account.id}/role`, {
                  method: "PATCH",
                  body: JSON.stringify({ role }),
                });
                setConfirm(false);
                await onSaved();
              } catch (err) {
                setError(err.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Xác nhận đổi quyền
          </button>
        </Modal>
      )}
    </>
  );
}
