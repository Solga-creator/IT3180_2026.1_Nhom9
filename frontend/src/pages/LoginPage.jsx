import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { Icon } from "../components/ui/Icons.jsx";
import { PasswordInput } from "../components/ui/PasswordInput.jsx";

const LEDGER_HIGHLIGHTS = [
  {
    icon: "building",
    title: "Diện tích chuẩn từng căn hộ",
    detail: "Làm căn cứ tính phí quản lý và dịch vụ thống nhất theo từng kỳ thu.",
  },
  {
    icon: "users",
    title: "Hồ sơ cư trú có lịch sử",
    detail: "Theo dõi thường trú, tạm trú, tạm vắng theo đúng ngày hiệu lực.",
  },
  {
    icon: "receipt",
    title: "Đối soát phí và biên lai minh bạch",
    detail: "Thông báo thu, phiếu thu và báo cáo quỹ lưu vết đầy đủ theo hộ.",
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [fullName, setFullName] = useState("");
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
        navigate(location.state?.from || "/", { replace: true });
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
            <svg
              className="brand-mark"
              width="34"
              height="34"
              viewBox="0 0 32 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <rect
                x="1"
                y="1"
                width="30"
                height="30"
                rx="7"
                fill="rgba(255,255,255,0.12)"
                stroke="rgba(255,255,255,0.28)"
              />
              <path
                d="M9 23V11.5L16 8L23 11.5V23"
                stroke="#F5F7FA"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M13 14.5H15M17 14.5H19M13 18H15M17 18H19M14.5 23V20.5H17.5V23"
                stroke="#F5F7FA"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <div className="brand-text">
              <span className="brand-name" style={{ color: "#f5f7fa" }}>
                BlueMoon
              </span>
              <span
                className="brand-code"
                style={{
                  background: "rgba(255, 255, 255, 0.14)",
                  color: "#f5f7fa",
                }}
              >
                SE09
              </span>
            </div>
          </div>

          <h1 style={{ marginTop: "var(--space-8)", fontSize: "1.75rem", lineHeight: 1.25 }}>
            Sổ cái quản lý căn hộ, nhân khẩu và thu phí chung cư BlueMoon
          </h1>
          <p className="muted" style={{ marginTop: "var(--space-3)", maxWidth: "44ch" }}>
            Cổng tác nghiệp dành cho Ban quản trị, kế toán, thủ quỹ và cư dân tra cứu
            nghĩa vụ tài chính minh bạch theo từng căn hộ.
          </p>
        </div>

        <div
          style={{
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.16)",
            borderRadius: "var(--radius-lg)",
            padding: "var(--space-5)",
            display: "grid",
            gap: "var(--space-4)",
          }}
        >
          {LEDGER_HIGHLIGHTS.map((item) => (
            <div
              key={item.title}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "var(--space-3)",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 32,
                  height: 32,
                  borderRadius: "var(--radius-md)",
                  background: "rgba(255, 255, 255, 0.12)",
                  color: "#f5f7fa",
                  flexShrink: 0,
                  marginTop: 2,
                }}
              >
                <Icon name={item.icon} size={17} />
              </span>
              <div>
                <div style={{ fontWeight: 600, fontSize: "0.94rem", color: "#f5f7fa" }}>
                  {item.title}
                </div>
                <p
                  className="muted"
                  style={{ margin: "2px 0 0", fontSize: "0.84rem", lineHeight: 1.45 }}
                >
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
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
              ? "Nhập đúng số phòng và họ tên đã khai báo với Ban quản trị để gửi yêu cầu duyệt tài khoản."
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
