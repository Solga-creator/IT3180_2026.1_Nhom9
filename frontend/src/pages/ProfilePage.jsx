import { useState } from "react";
import { api, setToken } from "../services/api.js";
import { useAuth } from "../contexts/useAuth.js";
import { Icon } from "../components/ui/Icons.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { PasswordInput } from "../components/ui/PasswordInput.jsx";
import { formatRole } from "../utils/format.js";

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user.fullName || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  async function saveProfile(event) {
    event.preventDefault();
    setProfileMessage("");
    setProfileError("");
    setSavingProfile(true);
    try {
      const data = await api("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({
          fullName,
          phone,
        }),
      });
      updateUser(data.user);
      setFullName(data.user.fullName);
      setPhone(data.user.phone);
      setProfileMessage("Đã cập nhật hồ sơ.");
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setPasswordMessage("");
    setPasswordError("");
    if (newPassword !== confirmPassword) {
      setPasswordError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setSavingPassword(true);
    try {
      const data = await api("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      if (data.token) {
        setToken(data.token);
      }
      if (data.user) {
        updateUser(data.user);
      }
      setPasswordMessage(data.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setPasswordError(error.message);
    } finally {
      setSavingPassword(false);
    }
  }

  const isResident = user.role === "RESIDENT";
  const showContactForm = !isResident && !user.mustChangePassword;

  return (
    <section>
      <div className="page-header dom-sec">
        <div>
          <div className="page-header-title-row">
            <span className="domain-icon-box dom-sec">
              <Icon name={showContactForm ? "idCard" : "lock"} size={20} />
            </span>
            <div>
              <h1 className="page-title">
                {showContactForm ? "Hồ sơ cá nhân & Bảo mật" : "Đổi mật khẩu tài khoản"}
              </h1>
              <p
                className="page-subtitle"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--space-2)",
                  flexWrap: "wrap",
                }}
              >
                <span>Định danh đăng nhập:</span>
                <strong className="mono">@{user.username}</strong>
                <StatusBadge status={user.role} />
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="side-by-side">
        {/* Left Visual Column: Digital Identity Pass */}
        <aside style={{ display: "grid", gap: "var(--space-4)" }}>
          <div className="access-keycard">
            <div
              className="row-actions"
              style={{ justifyContent: "space-between", marginBottom: "14px" }}
            >
              <div className="keycard-chip" aria-hidden="true" />
              <span className="mono" style={{ fontSize: "0.74rem", color: "#99f6e4" }}>
                BLUEMOON SE09 ID
              </span>
            </div>
            <small style={{ color: "rgba(226,238,248,0.75)" }}>
              {formatRole(user.role)}
            </small>
            <h3 style={{ margin: "4px 0", fontSize: "1.2rem" }}>
              {fullName || user.fullName}
            </h3>
            <p className="mono" style={{ margin: "0 0 12px", fontSize: "0.85rem", color: "#bae6fd" }}>
              @{user.username}
              {phone ? ` · ${phone}` : ""}
            </p>
            <div className="row-actions">
              <span className="status-badge tone-positive">
                <span className="status-dot" />
                Phiên xác thực JWT đang hoạt động
              </span>
            </div>
          </div>
        </aside>

        {/* Right Column: Contact Form & Password Form */}
        <div className={showContactForm ? "two-col" : ""}>
          {showContactForm && (
            <form className="surface-card dom-sec" onSubmit={saveProfile}>
              <div className="row-actions" style={{ gap: "8px", marginBottom: "6px" }}>
                <span className="domain-icon-box dom-sec" style={{ width: 32, height: 32 }}>
                  <Icon name="user" size={16} />
                </span>
                <h2 style={{ margin: 0 }}>Thông tin liên hệ</h2>
              </div>
              <p className="hint">
                Cập nhật họ tên hiển thị và số điện thoại liên hệ của thành viên Ban quản trị.
              </p>
              <label>
                Họ và tên
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                />
              </label>
              <label>
                Số điện thoại
                <input
                  type="tel"
                  maxLength={30}
                  placeholder="Ví dụ: 0912345678"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </label>
              {profileError && (
                <p className="error" role="alert">
                  {profileError}
                </p>
              )}
              {profileMessage && (
                <p className="ok" role="status">
                  {profileMessage}
                </p>
              )}
              <div className="row-actions" style={{ marginTop: "var(--space-4)" }}>
                <button type="submit" disabled={savingProfile}>
                  <Icon name="check" size={16} />
                  {savingProfile ? "Đang lưu…" : "Lưu hồ sơ"}
                </button>
              </div>
            </form>
          )}

          <form className="surface-card dom-sec" onSubmit={changePassword}>
            <div className="row-actions" style={{ gap: "8px", marginBottom: "6px" }}>
              <span className="domain-icon-box dom-sec" style={{ width: 32, height: 32 }}>
                <Icon name="lock" size={16} />
              </span>
              <h2 style={{ margin: 0 }}>Đổi mật khẩu</h2>
            </div>
            <p className="hint">
              Mật khẩu mới cần tối thiểu 6 ký tự. Sau khi đổi, phiên đăng nhập hiện tại sẽ được làm mới.
            </p>
            <label>
              Mật khẩu hiện tại
              <PasswordInput
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </label>
            <label>
              Mật khẩu mới
              <PasswordInput
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </label>
            <label>
              Nhập lại mật khẩu mới
              <PasswordInput
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </label>
            {passwordError && (
              <p className="error" role="alert">
                {passwordError}
              </p>
            )}
            {passwordMessage && (
              <p className="ok" role="status">
                {passwordMessage}
              </p>
            )}
            <div className="row-actions" style={{ marginTop: "var(--space-4)" }}>
              <button type="submit" disabled={savingPassword}>
                <Icon name="key" size={16} />
                {savingPassword ? "Đang đổi…" : "Đổi mật khẩu"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
