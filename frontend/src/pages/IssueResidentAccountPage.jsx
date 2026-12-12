import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { Icon } from "../components/ui/Icons.jsx";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { PasswordInput } from "../components/ui/PasswordInput.jsx";

export default function IssueResidentAccountPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const canEdit = ["ADMIN", "BQT"].includes(user.role);
  const preselectedResidentId = searchParams.get("residentId") || "";
  const preselectedRoom = searchParams.get("room") || "";

  const [candidates, setCandidates] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [candidateFilter, setCandidateFilter] = useState(preselectedRoom);
  const [residentId, setResidentId] = useState(preselectedResidentId);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [actionId, setActionId] = useState(null);

  const filteredCandidates = candidateFilter.trim()
    ? candidates.filter((person) => {
        const kw = candidateFilter.trim().toLowerCase();
        return (
          String(person.fullName).toLowerCase().includes(kw) ||
          String(person.roomNumber).toLowerCase().includes(kw)
        );
      })
    : candidates;

  const effectiveResidentId = filteredCandidates.some(
    (person) => String(person.id) === String(residentId),
  )
    ? String(residentId)
    : filteredCandidates[0]
      ? String(filteredCandidates[0].id)
      : "";

  const selectedPerson =
    filteredCandidates.find(
      (person) => String(person.id) === String(effectiveResidentId),
    ) || null;

  async function load() {
    const [people, issued] = await Promise.all([
      api("/api/resident-accounts/candidates"),
      api("/api/resident-accounts"),
    ]);
    setCandidates(people.residents || []);
    setAccounts(issued.accounts || []);
    setResidentId((current) => {
      const stillThere = (people.residents || []).some(
        (person) => String(person.id) === current,
      );
      if (stillThere) return current;
      return people.residents?.[0] ? String(people.residents[0].id) : "";
    });
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      api("/api/resident-accounts/candidates"),
      api("/api/resident-accounts"),
    ])
      .then(([people, issued]) => {
        if (!active) return;
        const list = people.residents || [];
        setCandidates(list);
        setAccounts(issued.accounts || []);
        if (
          preselectedResidentId &&
          list.some((p) => String(p.id) === String(preselectedResidentId))
        ) {
          setResidentId(String(preselectedResidentId));
        } else {
          setResidentId(list[0] ? String(list[0].id) : "");
        }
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
  }, [preselectedResidentId]);

  async function onSubmit(event) {
    event.preventDefault();
    if (!effectiveResidentId) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await api("/api/resident-accounts", {
        method: "POST",
        body: JSON.stringify({
          residentId: Number(effectiveResidentId),
          username,
          password,
        }),
      });
      setMessage(
        `Đã cấp tài khoản ${data.account.username} (phòng ${data.account.roomNumber}).`,
      );
      setUsername("");
      setPassword("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(account) {
    setError("");
    setMessage("");
    setDeletingId(account.id);
    try {
      await api(`/api/resident-accounts/${account.id}`, { method: "DELETE" });
      setMessage(`Đã xóa tài khoản ${account.username}.`);
      setConfirmId(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  async function onApprove(account) {
    setError("");
    setMessage("");
    setActionId(account.id);
    try {
      await api(`/api/resident-accounts/${account.id}/approve`, {
        method: "PATCH",
      });
      setMessage(`Đã duyệt tài khoản cư dân ${account.username}.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId(null);
    }
  }

  async function onResetPassword(account) {
    setError("");
    setMessage("");
    setActionId(account.id);
    try {
      const data = await api(
        `/api/resident-accounts/${account.id}/reset-password`,
        {
          method: "POST",
        },
      );
      const tempPw = data.temporaryPassword || data.defaultPassword;
      setMessage(
        `Đã cấp mật khẩu tạm thời "${tempPw}" cho tài khoản ${data.username} (đã thu hồi các phiên đăng nhập cũ và yêu cầu đổi mật khẩu khi đăng nhập).`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId(null);
    }
  }

  const pendingAccounts = accounts.filter((a) => a.accountStatus === "PENDING");
  const activeAccounts = accounts.filter((a) => a.accountStatus !== "PENDING");

  return (
    <section>
      <div className="page-header dom-res">
        <div>
          <div className="page-header-title-row">
            <span className="domain-icon-box dom-res">
              <Icon name="idCard" size={20} />
            </span>
            <div>
              <h1 className="page-title">Thẻ &amp; Tài khoản cư dân</h1>
              <p className="page-subtitle">
                Phê duyệt yêu cầu cư dân tự đăng ký và phát hành thẻ tài khoản
                truy cập cổng &ldquo;Căn hộ của tôi&rdquo;.
              </p>
            </div>
          </div>
        </div>
        <div className="page-actions">
          <span className="domain-pill dom-res">
            <Icon name="userCheck" size={13} />
            Đang hoạt động: {activeAccounts.length}
          </span>
          {pendingAccounts.length > 0 && (
            <span className="domain-pill dom-bill">
              <Icon name="clock" size={13} />
              Chờ duyệt: {pendingAccounts.length}
            </span>
          )}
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

      {pendingAccounts.length > 0 && (
        <div
          className="surface-card dom-bill"
          style={{
            marginBottom: "var(--space-5)",
            borderColor: "rgba(217, 119, 6, 0.38)",
          }}
        >
          <div
            className="row-actions"
            style={{
              justifyContent: "space-between",
              marginBottom: "var(--space-3)",
            }}
          >
            <div className="row-actions" style={{ gap: "10px" }}>
              <span className="domain-icon-box dom-bill" style={{ width: 34, height: 34 }}>
                <Icon name="clock" size={17} />
              </span>
              <h2 style={{ margin: 0 }}>
                Yêu cầu tự đăng ký chờ duyệt ({pendingAccounts.length})
              </h2>
            </div>
            <StatusBadge status="PENDING" label="Chờ phê duyệt" />
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Tên đăng nhập</th>
                  <th>Họ tên</th>
                  <th>Phòng</th>
                  <th>Trạng thái</th>
                  <th>Thao tác nhanh</th>
                </tr>
              </thead>
              <tbody>
                {pendingAccounts.map((account) => (
                  <tr key={account.id}>
                    <td>
                      <strong className="mono">{account.username}</strong>
                    </td>
                    <td>{account.fullName}</td>
                    <td>
                      <RoomBadge roomNumber={account.roomNumber} />
                    </td>
                    <td>
                      <StatusBadge status="PENDING" label="Chờ duyệt" />
                    </td>
                    <td>
                      <span className="row-actions">
                        <button
                          type="button"
                          disabled={
                            !canEdit ||
                            actionId === account.id ||
                            deletingId === account.id
                          }
                          onClick={() => onApprove(account)}
                        >
                          <Icon name="check" size={15} />
                          {actionId === account.id ? "Đang duyệt…" : "Duyệt"}
                        </button>
                        {confirmId === account.id ? (
                          <>
                            <button
                              type="button"
                              className="danger"
                              disabled={!canEdit || deletingId === account.id}
                              onClick={() => onDelete(account)}
                            >
                              {deletingId === account.id
                                ? "Đang từ chối…"
                                : "Xác nhận từ chối"}
                            </button>
                            <button
                              type="button"
                              className="secondary"
                              disabled={deletingId === account.id}
                              onClick={() => setConfirmId(null)}
                            >
                              Hủy
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="danger"
                            disabled={
                              !canEdit ||
                              actionId === account.id ||
                              deletingId === account.id
                            }
                            onClick={() => setConfirmId(account.id)}
                          >
                            <Icon name="close" size={15} />
                            Từ chối
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="side-by-side-reverse">
        <div className="surface-card dom-res">
          <div className="row-actions" style={{ gap: "10px", marginBottom: "var(--space-3)" }}>
            <span className="domain-icon-box dom-res" style={{ width: 34, height: 34 }}>
              <Icon name="users" size={17} />
            </span>
            <div>
              <h2 style={{ margin: 0 }}>
                Tài khoản cư dân đang hoạt động ({activeAccounts.length})
              </h2>
              <small>Danh sách cư dân đã có quyền tra cứu thông tin hộ &amp; hóa đơn</small>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">
              <p className="muted">Đang tải danh sách tài khoản cư dân…</p>
            </div>
          ) : activeAccounts.length === 0 ? (
            <div className="empty-state">
              <Icon name="users" size={24} />
              <p style={{ margin: 0 }}>
                Chưa có tài khoản cư dân nào đang hoạt động.
              </p>
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Tên đăng nhập</th>
                    <th>Họ tên</th>
                    <th>Phòng</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {activeAccounts.map((account) => (
                    <tr key={account.id}>
                      <td>
                        <strong className="mono">{account.username}</strong>
                      </td>
                      <td>{account.fullName}</td>
                      <td>
                        <RoomBadge roomNumber={account.roomNumber} />
                      </td>
                      <td>
                        <StatusBadge
                          status={account.accountStatus || "ACTIVE"}
                        />
                      </td>
                      <td>
                        {confirmId === account.id ? (
                          <span className="row-actions">
                            <button
                              type="button"
                              className="danger"
                              disabled={deletingId === account.id}
                              onClick={() => onDelete(account)}
                            >
                              {deletingId === account.id
                                ? "Đang xóa…"
                                : "Xác nhận"}
                            </button>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => setConfirmId(null)}
                            >
                              Hủy
                            </button>
                          </span>
                        ) : (
                          <span className="row-actions">
                            <button
                              type="button"
                              className="link"
                              disabled={!canEdit || actionId === account.id}
                              onClick={() => onResetPassword(account)}
                            >
                              <Icon name="key" size={15} />
                              Đặt lại MK
                            </button>
                            <button
                              type="button"
                              className="danger"
                              disabled={!canEdit}
                              onClick={() => setConfirmId(account.id)}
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
        </div>

        <aside style={{ display: "grid", gap: "var(--space-4)" }}>
          {/* Visual Digital Resident Keycard Preview */}
          <div className="access-keycard">
            <div
              className="row-actions"
              style={{ justifyContent: "space-between", marginBottom: "14px" }}
            >
              <div className="keycard-chip" aria-hidden="true" />
              <span className="mono" style={{ fontSize: "0.74rem", color: "#99f6e4" }}>
                BLUEMOON RESIDENT PASS
              </span>
            </div>
            <div style={{ marginBottom: "12px" }}>
              <small style={{ color: "rgba(226,238,248,0.72)" }}>Chủ thẻ dự kiến</small>
              <h3 style={{ margin: "2px 0 4px", fontSize: "1.1rem" }}>
                {selectedPerson ? selectedPerson.fullName : "Chọn nhân khẩu bên dưới"}
              </h3>
              <div className="row-actions" style={{ justifyContent: "space-between" }}>
                <span className="mono" style={{ fontSize: "0.82rem", color: "#bae6fd" }}>
                  @{username || "ten_dang_nhap"}
                </span>
                {selectedPerson && (
                  <span
                    className="room-badge"
                    style={{
                      background: "rgba(45,212,191,0.18)",
                      color: "#ffffff",
                      borderColor: "rgba(45,212,191,0.4)",
                    }}
                  >
                    P.{selectedPerson.roomNumber}
                  </span>
                )}
              </div>
            </div>
          </div>

          <form className="surface-card dom-res" onSubmit={onSubmit}>
            <div className="row-actions" style={{ gap: "8px", marginBottom: "6px" }}>
              <span className="domain-icon-box dom-res" style={{ width: 32, height: 32 }}>
                <Icon name="userPlus" size={16} />
              </span>
              <h2 style={{ margin: 0 }}>Cấp tài khoản cư dân</h2>
            </div>
            <p className="hint">
              Chọn nhân khẩu chưa có tài khoản để cấp trực tiếp quyền đăng nhập cổng cư dân.
            </p>
            <label>
              Tìm nhanh nhân khẩu theo tên hoặc số phòng
              <input
                value={candidateFilter}
                onChange={(event) => {
                  const nextKw = event.target.value;
                  setCandidateFilter(nextKw);
                  const matches = nextKw.trim()
                    ? candidates.filter((p) => {
                        const kw = nextKw.trim().toLowerCase();
                        return (
                          String(p.fullName).toLowerCase().includes(kw) ||
                          String(p.roomNumber).toLowerCase().includes(kw)
                        );
                      })
                    : candidates;
                  if (matches[0]) {
                    setResidentId(String(matches[0].id));
                  }
                }}
                placeholder="Gõ số phòng (vd: 050) hoặc tên"
              />
            </label>
            <label>
              Nhân khẩu ({filteredCandidates.length} người phù hợp)
              <select
                value={effectiveResidentId}
                onChange={(event) => setResidentId(event.target.value)}
                required
                disabled={filteredCandidates.length === 0}
              >
                {filteredCandidates.length === 0 ? (
                  <option value="">
                    Không có nhân khẩu chưa cấp tài khoản khớp bộ lọc
                  </option>
                ) : (
                  filteredCandidates.map((person) => (
                    <option key={person.id} value={person.id}>
                      Phòng {person.roomNumber} · {person.fullName} (
                      {person.relationship})
                    </option>
                  ))
                )}
              </select>
            </label>
            <label>
              Tên đăng nhập
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Ví dụ: p101_an"
                autoComplete="off"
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
            <div style={{ marginTop: "var(--space-4)" }}>
              <button
                type="submit"
                disabled={!canEdit || busy || !effectiveResidentId}
                style={{ width: "100%" }}
              >
                <Icon name="userPlus" size={16} />
                {busy ? "Đang cấp…" : "Cấp tài khoản"}
              </button>
            </div>
          </form>
        </aside>
      </div>
    </section>
  );
}
