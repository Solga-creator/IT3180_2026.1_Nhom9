import { useEffect, useMemo, useState } from "react";
import StaffRoleEditor from "../components/billing/StaffRoleEditor.jsx";
import { api } from "../services/api.js";
import { useAuth } from "../contexts/useAuth.js";
import { Icon } from "../components/ui/Icons.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { PasswordInput } from "../components/ui/PasswordInput.jsx";
import { formatRole } from "../utils/format.js";
import { StaffKeycard } from "../components/ui/Visuals.jsx";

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
          className="danger sm"
          disabled={deletingId === account.id}
          onClick={() => onDelete(account)}
        >
          {deletingId === account.id ? "Đang xóa…" : "Xác nhận"}
        </button>
        <button type="button" className="secondary sm" onClick={onCancel}>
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
      <button type="button" className="link danger-text" onClick={() => onConfirm(account.id)}>
        <Icon name="trash" size={15} />
        Xóa
      </button>
    </span>
  );
}

const ROLE_SCOPE = {
  ADMIN: "Toàn quyền hệ thống, phân quyền & nhật ký kiểm toán",
  BQT: "Quản lý căn hộ, nhân khẩu, tài khoản cư dân & đợt quỹ",
  ACCOUNTANT: "Chốt đơn giá m², phát hành & thay thế bảng thu kỳ",
  TREASURER: "Thu phí bắt buộc, ghi nhận đóng góp & cấp biên lai",
};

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
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [showIssueForm, setShowIssueForm] = useState(false);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        formatRole(u.role).toLowerCase().includes(q),
    );
  }, [users, search]);

  const selected = filtered.find((u) => u.id === selectedId) || filtered[0] || null;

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
      setShowIssueForm(false);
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
        `Đã cấp mật khẩu tạm thời "${tempPw}" cho tài khoản ${data.username}.`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setResettingId(null);
    }
  }

  return (
    <section>
      <div className="page-header dom-sec">
        <div>
          <div className="page-header-title-row">
            <span className="domain-icon-box dom-sec">
              <Icon name="shield" size={20} />
            </span>
            <div>
              <h1 className="page-title">Phân quyền BQT &amp; thẻ truy cập</h1>
              <p className="page-subtitle">
                Cấp thẻ định danh nhân sự, gán vai trò nghiệp vụ và thu hồi quyền
                an toàn.
              </p>
            </div>
          </div>
        </div>
        <div className="page-actions">
          <button
            type="button"
            onClick={() => {
              setError("");
              setShowIssueForm(true);
            }}
          >
            <Icon name="plus" size={16} />
            Cấp thẻ tài khoản
          </button>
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

      <div className="accounts-toolbar">
        <label className="search-field">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Tìm theo tên, tài khoản hoặc vai trò…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <span className="domain-pill dom-sec">
          <Icon name="idCard" size={13} />
          {users.length} thẻ đang hoạt động
        </span>
      </div>

      {loading ? (
        <p className="muted">Đang tải danh sách tài khoản…</p>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <Icon name="shield" size={24} />
          <p style={{ margin: 0 }}>Không có tài khoản nào khớp bộ lọc.</p>
        </div>
      ) : (
        <StaffKeycardGrid
          filtered={filtered}
          selectedId={selected?.id}
          setSelectedId={setSelectedId}
        />
      )}

      {selected && (
        <SelectedAccountPanel
          selected={selected}
          user={user}
          confirmId={confirmId}
          deletingId={deletingId}
          resettingId={resettingId}
          onDelete={onDelete}
          onResetPassword={onResetPassword}
          onConfirm={setConfirmId}
          onCancel={() => setConfirmId(null)}
          load={load}
        />
      )}

      {showIssueForm && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="issue-account-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setShowIssueForm(false);
          }}
        >
          <form className="modal-card" onSubmit={onSubmit}>
            <div className="modal-heading">
              <h2 id="issue-account-title" style={{ margin: 0 }}>
                Cấp thẻ tài khoản mới
              </h2>
              <button
                type="button"
                className="ghost icon-only"
                aria-label="Đóng"
                onClick={() => !busy && setShowIssueForm(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <p className="hint">Phạm vi: {ROLE_SCOPE[role]}</p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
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
                required
              />
            </label>
            <label>
              Mật khẩu khởi tạo
              <PasswordInput
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={6}
                required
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
            <button type="submit" disabled={busy} style={{ width: "100%" }}>
              {busy ? "Đang cấp…" : "Cấp tài khoản"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

function StaffKeycardGrid({ filtered, selectedId, setSelectedId }) {
  return (
    <div className="staff-keycard-grid">
      {filtered.map((account, index) => (
        <StaffKeycard
          key={account.id}
          account={account}
          selected={account.id === selectedId}
          onSelect={() => setSelectedId(account.id)}
          idLabel={`BQT-${String(index + 1).padStart(3, "0")}`}
        />
      ))}
    </div>
  );
}

function SelectedAccountPanel({
  selected,
  user,
  confirmId,
  deletingId,
  resettingId,
  onDelete,
  onResetPassword,
  onConfirm,
  onCancel,
  load,
}) {
  return (
    <div className="surface-card dom-sec" style={{ marginTop: "var(--space-5)" }}>
      <div className="row-actions" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>Thẻ đang chọn: {selected.fullName}</h2>
          <small>{formatRole(selected.role)} · @{selected.username}</small>
        </div>
        <StaffRoleEditor account={selected} currentUserId={user.id} onSaved={load} />
      </div>
      <p className="hint" style={{ marginTop: 8 }}>
        {ROLE_SCOPE[selected.role]}
      </p>
      <div className="staff-keycard-actions" style={{ border: 0, paddingTop: 4 }}>
        <AccountActions
          account={selected}
          currentUserId={user.id}
          confirmId={confirmId}
          deletingId={deletingId}
          resettingId={resettingId}
          onDelete={onDelete}
          onResetPassword={onResetPassword}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      </div>
    </div>
  );
}