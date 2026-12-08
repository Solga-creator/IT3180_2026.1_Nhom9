import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { useAuth } from "../contexts/useAuth.js";
import { formatRole } from "../utils/format.js";

const STAFF_ROLE_OPTIONS = [
  { value: "BQT", label: "Thành viên BQT" },
  { value: "ACCOUNTANT", label: "Kế toán BQT" },
  { value: "TREASURER", label: "Thủ quỹ BQT" },
  { value: "ADMIN", label: "Quản trị" },
];

function AccountActions({
  account,
  currentUserId,
  confirmId,
  deletingId,
  onDelete,
  onConfirm,
  onCancel,
}) {
  if (account.id === currentUserId) {
    return <span className="muted">Đang dùng</span>;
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
        <button type="button" className="link" onClick={onCancel}>
          Hủy
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      className="danger"
      onClick={() => onConfirm(account.id)}
    >
      Xóa
    </button>
  );
}

export default function IssueAccountPage() {
  const { user } = useAuth();
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("BQT");
  const [roleDrafts, setRoleDrafts] = useState({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [users, setUsers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [savingRoleId, setSavingRoleId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  async function load() {
    const data = await api("/api/accounts");
    const list = data.users || [];
    setUsers(list);
    setRoleDrafts(
      Object.fromEntries(list.map((account) => [account.id, account.role])),
    );
  }

  useEffect(() => {
    let active = true;
    api("/api/accounts")
      .then((data) => {
        if (!active) return;
        const list = data.users || [];
        setUsers(list);
        setRoleDrafts(
          Object.fromEntries(list.map((account) => [account.id, account.role])),
        );
      })
      .catch((err) => {
        if (active) setError(err.message);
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
      setMessage(`Đã cấp tài khoản ${data.user.username} (${formatRole(data.user.role)}).`);
      setUsername("");
      setFullName("");
      setPassword("");
      setRole("BQT");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onSaveRole(target) {
    const nextRole = roleDrafts[target.id] || target.role;
    setError("");
    setMessage("");
    setSavingRoleId(target.id);
    try {
      const data = await api(`/api/accounts/${target.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole }),
      });
      setMessage(
        `Đã cập nhật vai trò cho ${data.user.username}: ${formatRole(data.user.role)}.`,
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRoleId(null);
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

  return (
    <section>
      <h1>Cấp tài khoản thành viên BQT</h1>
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
      <form className="card form" onSubmit={onSubmit}>
        <label>
          Tên đăng nhập
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
        </label>
        <label>
          Họ tên
          <input
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            required
          />
        </label>
        <label>
          Mật khẩu khởi tạo
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={6}
          />
        </label>
        <label>
          Vai trò chi tiết (US-018)
          <select
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            {STAFF_ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={busy}>
          Cấp
        </button>
      </form>
      <h2>Tài khoản đã cấp</h2>
      <table>
        <thead>
          <tr>
            <th>Tên đăng nhập</th>
            <th>Họ tên</th>
            <th>Vai trò (US-018)</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {users.map((account) => {
            const draftRole = roleDrafts[account.id] || account.role;
            return (
              <tr key={account.id}>
                <td>{account.username}</td>
                <td>{account.fullName}</td>
                <td>
                  {account.id === user.id ? (
                    <span>{formatRole(account.role)}</span>
                  ) : (
                    <span className="row-actions">
                      <select
                        value={draftRole}
                        onChange={(event) =>
                          setRoleDrafts((prev) => ({
                            ...prev,
                            [account.id]: event.target.value,
                          }))
                        }
                        disabled={savingRoleId === account.id}
                      >
                        {STAFF_ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="secondary"
                        style={{ marginTop: 0 }}
                        disabled={
                          savingRoleId === account.id ||
                          draftRole === account.role
                        }
                        onClick={() => onSaveRole(account)}
                      >
                        {savingRoleId === account.id ? "Đang lưu…" : "Lưu vai trò"}
                      </button>
                    </span>
                  )}
                </td>
                <td>
                  <AccountActions
                    account={account}
                    currentUserId={user.id}
                    confirmId={confirmId}
                    deletingId={deletingId}
                    onDelete={onDelete}
                    onConfirm={setConfirmId}
                    onCancel={() => setConfirmId(null)}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
