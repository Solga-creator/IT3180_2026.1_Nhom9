import { useEffect, useState } from "react";
import StaffRoleEditor from "../components/billing/StaffRoleEditor.jsx";
import { api } from "../services/api.js";
import { useAuth } from "../contexts/useAuth.js";
import { Icon } from "../components/ui/Icons.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { PasswordInput } from "../components/ui/PasswordInput.jsx";

function AccountActions({
  account,
  currentUserId,
  confirmId,
  deletingId,
  resettingId,
  onDelete,
  onResetPassword,
  onConfirm,
  onCancel,
}) {
  if (account.id === currentUserId) {
    return <StatusBadge status="ACTIVE" label="Đang đăng nhập" tone="info" />;
  }

  if (confirmId === account.id) {
    return (
      <span className="row-actions">
        <button
          type="button"
          className="danger"
          disabled={deletingId === account.id}
          onClick={() => onDelete(account)}
        >
          {deletingId === account.id ? "Đang xóa…" : "Xác nhận"}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Hủy
        </button>
      </span>
    );
  }

  return (
    <span className="row-actions">
      <button
        type="button"
        className="link"
        disabled={resettingId === account.id}
        onClick={() => onResetPassword(account)}
      >
        <Icon name="key" size={15} />
        {resettingId === account.id ? "Đang đặt lại…" : "Đặt lại MK"}
      </button>
      <button
        type="button"
        className="danger"
        onClick={() => onConfirm(account.id)}
      >
        <Icon name="trash" size={15} />
        Xóa
      </button>
    </span>
  );
}

export default function IssueAccountPage() {
  const { user } = useAuth();
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("BQT");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [resettingId, setResettingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  async function load() {
    const data = await api("/api/accounts");
    setUsers(data.users || []);
  }

  useEffect(() => {
    let active = true;
    api("/api/accounts")
      .then((data) => {
        if (active) setUsers(data.users || []);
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
    setBusy(true);
    try {
      const data = await api("/api/accounts", {
        method: "POST",
        body: JSON.stringify({
          username,
          fullName,
          password,
          role,
        }),
      });
      setMessage(`Đã cấp tài khoản ${data.user.username}.`);
      setUsername("");
      setFullName("");
      setPassword("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(target) {
    if (target.id === user.id) return;
    setError("");
    setMessage("");
    setDeletingId(target.id);
    try {
      await api(`/api/accounts/${target.id}`, { method: "DELETE" });
      setMessage(`Đã xóa tài khoản ${target.username}.`);
      setConfirmId(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  async function onResetPassword(target) {
    setError("");
    setMessage("");
    setResettingId(target.id);
    try {
      const data = await api(`/api/accounts/${target.id}/reset-password`, {
        method: "POST",
      });
      const tempPw = data.temporaryPassword || data.defaultPassword;
      setMessage(
        `Đã cấp mật khẩu tạm thời "${tempPw}" cho tài khoản ${data.username} (đã thu hồi các phiên đăng nhập cũ và yêu cầu đổi mật khẩu khi đăng nhập).`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setResettingId(null);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Tài khoản Ban quản trị</h1>
          <p className="page-subtitle">
            Cấp tài khoản nhân sự, điều chỉnh phân quyền nghiệp vụ và đặt lại mật khẩu tạm thời.
          </p>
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

      <div className="split-aside">
        <div>
          <h2 style={{ marginBottom: "var(--space-3)" }}>
            Danh sách tài khoản ({users.length})
          </h2>
          {loading ? (
            <div className="empty-state">
              <p className="muted">Đang tải danh sách tài khoản…</p>
            </div>
          ) : users.length === 0 ? (
            <div className="empty-state">
              <Icon name="shield" size={24} />
              <p style={{ margin: 0 }}>Chưa có tài khoản Ban quản trị nào được cấp.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Tên đăng nhập</th>
                    <th>Họ tên</th>
                    <th>Vai trò</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((account) => (
                    <tr key={account.id}>
                      <td>
                        <strong className="mono">{account.username}</strong>
                      </td>
                      <td>{account.fullName}</td>
                      <td>
                        <StaffRoleEditor
                          account={account}
                          currentUserId={user.id}
                          onSaved={load}
                        />
                      </td>
                      <td>
                        <AccountActions
                          account={account}
                          currentUserId={user.id}
                          confirmId={confirmId}
                          deletingId={deletingId}
                          resettingId={resettingId}
                          onDelete={onDelete}
                          onResetPassword={onResetPassword}
                          onConfirm={setConfirmId}
                          onCancel={() => setConfirmId(null)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form className="surface-card" onSubmit={onSubmit}>
          <h2>Cấp tài khoản mới</h2>
          <p className="hint">
            Tạo tài khoản cho thành viên Ban quản trị, kế toán hoặc thủ quỹ.
          </p>
          <label>
            Tên đăng nhập
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Ví dụ: ketoan01"
              autoComplete="off"
              required
            />
          </label>
          <label>
            Họ tên
            <input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Nhập họ và tên đầy đủ"
              required
            />
          </label>
          <label>
            Mật khẩu khởi tạo
            <PasswordInput
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              autoComplete="new-password"
              required
              minLength={6}
            />
          </label>
          <label>
            Vai trò
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="BQT">Thành viên BQT</option>
              <option value="ACCOUNTANT">Kế toán</option>
              <option value="TREASURER">Thủ quỹ</option>
              <option value="ADMIN">Quản trị</option>
            </select>
          </label>
          <div style={{ marginTop: "var(--space-4)" }}>
            <button type="submit" disabled={busy} style={{ width: "100%" }}>
              <Icon name="userPlus" size={16} />
              {busy ? "Đang cấp…" : "Cấp tài khoản"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
