import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { Icon } from "../components/ui/Icons.jsx";
import { PasswordInput } from "../components/ui/PasswordInput.jsx";
import { todayIsoDate } from "../utils/format.js";
import { BrandMark } from "../layouts/AppLayout.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function switchMode(register) {
    if (busy || isRegisterMode === register) return;
    setError("");
    setMessage("");
    setIsRegisterMode(register);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (isRegisterMode) {
        await api("/api/auth/register-resident", {
          method: "POST",
          body: JSON.stringify({
            roomNumber,
            fullName,
            birthDate,
            username,
            password,
          }),
        });
        setMessage(
          "Đã gửi yêu cầu đăng ký tài khoản cư dân. Vui lòng chờ Ban quản trị phê duyệt.",
        );
        setIsRegisterMode(false);
        setPassword("");
      } else {
        await login(username, password);
        const from = location.state?.from;
        const target =
          typeof from === "string"
            ? from
            : from?.pathname
              ? `${from.pathname}${from.search || ""}`
              : "/";
        navigate(target, { replace: true });
      }
    } catch (err) {
      setError(err.message || "Thao tác thất bại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-split">
      <aside className="auth-brand-panel" aria-label="Giới thiệu hệ thống BlueMoon">
        <div>
          <div className="brand-lockup" style={{ color: "#f5f7fa" }}>
            <BrandMark />
            <div className="brand-text">
              <span className="brand-name" style={{ color: "#f5f7fa" }}>
                BlueMoon
              </span>
              <span className="brand-code">SE09</span>
            </div>
          </div>

          <h1
            style={{
              marginTop: "var(--space-8)",
              fontSize: "1.8rem",
              fontWeight: 700,
              lineHeight: 1.24,
              maxWidth: "24ch",
            }}
          >
            Sổ cái quản trị căn hộ, cư trú và thu phí chung cư
          </h1>
          <p
            className="muted"
            style={{
              marginTop: "var(--space-3)",
              maxWidth: "46ch",
              fontSize: "0.94rem",
              lineHeight: 1.55,
            }}
          >
            Cổng tác nghiệp thống nhất cho Ban quản trị, kế toán, thủ quỹ và cư
            dân đối soát diện tích, hóa đơn kỳ và biên nhận quỹ tự nguyện.
          </p>
        </div>

        <div className="auth-ledger-preview" aria-hidden="true">
          <div className="auth-ledger-head">
            <div className="row-actions">
              <span className="room-badge">P.050</span>
              <strong style={{ fontSize: "0.88rem", color: "var(--ink-strong)" }}>
                Phiếu đối soát kỳ 2026-12
              </strong>
            </div>
            <span className="status-badge tone-positive">
              <span className="status-dot" />
              Đã đối soát
            </span>
          </div>
          <div className="auth-ledger-body">
            <div className="auth-ledger-row">
              <span>Phí dịch vụ · 60 m² × 6.000 đ</span>
              <strong>360.000 đ</strong>
            </div>
            <div className="auth-ledger-row">
              <span>Phí quản lý · 60 m² × 7.500 đ</span>
              <strong>450.000 đ</strong>
            </div>
            <div className="auth-ledger-row">
              <span>Đóng góp Quỹ Khuyến học (tự nguyện)</span>
              <strong>200.000 đ</strong>
            </div>
            <div className="auth-ledger-total">
              <span>Tổng nghĩa vụ phí kỳ</span>
              <strong>810.000 đ</strong>
            </div>
          </div>
        </div>

        <p
          className="mono"
          style={{
            margin: 0,
            fontSize: "0.78rem",
            color: "var(--sidebar-text-muted)",
          }}
        >
          BlueMoon SE09 · Lưu vết kiểm toán tự động & phân quyền theo vai trò
        </p>
      </aside>

      <main className="auth-form-panel">
        <form className="auth-card" onSubmit={onSubmit}>
          <div
            role="tablist"
            aria-label="Chế độ xác thực"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "var(--space-1)",
              padding: "4px",
              marginBottom: "var(--space-5)",
              background: "var(--bg-canvas)",
              border: "1px solid var(--border-hairline)",
              borderRadius: "var(--radius-md)",
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isRegisterMode}
              className={!isRegisterMode ? "" : "ghost"}
              disabled={busy}
              onClick={() => switchMode(false)}
              style={{ minHeight: 36 }}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegisterMode}
              className={isRegisterMode ? "" : "ghost"}
              disabled={busy}
              onClick={() => switchMode(true)}
              style={{ minHeight: 36 }}
            >
              Cư dân đăng ký
            </button>
          </div>

          <h2 style={{ fontSize: "1.3rem", marginBottom: "var(--space-1)" }}>
            {isRegisterMode ? "Đăng ký tài khoản cư dân" : "Đăng nhập hệ thống"}
          </h2>
          <p className="muted" style={{ fontSize: "0.88rem", marginBottom: "var(--space-4)" }}>
            {isRegisterMode
              ? "Nhập đúng số phòng, họ tên và ngày sinh đã khai báo với Ban quản trị để gửi yêu cầu duyệt tài khoản."
              : "Dành cho thành viên Ban quản trị và cư dân đã được duyệt tài khoản."}
          </p>

          {error && (
            <p
              className="error"
              role="alert"
              style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-2)" }}
            >
              <Icon name="alert" size={18} />
              <span>{error}</span>
            </p>
          )}
          {message && (
            <p
              className="ok"
              role="status"
              style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-2)" }}
            >
              <Icon name="check" size={18} />
              <span>{message}</span>
            </p>
          )}

          {isRegisterMode && (
            <>
              <label>
                Số phòng căn hộ
                <input
                  name="roomNumber"
                  placeholder="Ví dụ: 050, 101"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  required
                />
              </label>
              <label>
                Họ và tên nhân khẩu
                <input
                  name="fullName"
                  placeholder="Nhập đúng họ tên trong hồ sơ hộ"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </label>
              <label>
                Ngày sinh
                <input
                  type="date"
                  name="birthDate"
                  max={todayIsoDate()}
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  required
                />
              </label>
            </>
          )}

          <label>
            Tên đăng nhập
            <input
              name="username"
              autoComplete="username"
              placeholder="Nhập tên đăng nhập"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>

          <label>
            Mật khẩu
            <PasswordInput
              name="password"
              autoComplete={isRegisterMode ? "new-password" : "current-password"}
              placeholder={isRegisterMode ? "Tối thiểu 6 ký tự" : "Nhập mật khẩu"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={isRegisterMode ? 6 : undefined}
            />
          </label>

          <div style={{ marginTop: "var(--space-5)", display: "grid", gap: "var(--space-2)" }}>
            <button type="submit" disabled={busy} style={{ width: "100%" }}>
              {busy
                ? "Đang xử lý…"
                : isRegisterMode
                  ? "Gửi yêu cầu duyệt"
                  : "Đăng nhập"}
              {!busy && <Icon name="arrowRight" size={16} />}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
