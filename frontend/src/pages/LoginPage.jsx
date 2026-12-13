import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { Icon } from "../components/ui/Icons.jsx";
import { PasswordInput } from "../components/ui/PasswordInput.jsx";
import { todayIsoDate } from "../utils/format.js";
import { BrandMark } from "../layouts/AppLayout.jsx";
import { ThemeToggle } from "../components/ui/ThemeToggle.jsx";
import { IsoTower } from "../components/ui/BuildingVisualizer.jsx";
import { Avatar } from "../components/ui/Visuals.jsx";

const SHOWCASE_METRICS = [
  { label: "Phí theo diện tích", value: "m²", tone: "positive", icon: "building" },
  { label: "Hồ sơ hộ", value: "Hộ", tone: "info", icon: "users" },
  { label: "Quỹ tự nguyện", value: "Quỹ", tone: "res", icon: "handHeart" },
];

const ROLE_PILLS = [
  { label: "Ban Quản Trị", className: "dom-sec", icon: "shield" },
  { label: "Kế Toán & Thủ Quỹ", className: "dom-bill", icon: "wallet" },
  { label: "Cư Dân", className: "dom-res", icon: "key" },
];

const FEATURE_CARDS = [
  {
    domainClass: "dom-apt",
    icon: "floorPlan",
    title: "Sơ đồ Căn hộ",
    desc: "Lưới trạng thái thời gian thực: đang ở, trống, bảo trì.",
    visual: "grid",
  },
  {
    domainClass: "dom-res",
    icon: "users",
    title: "Hộ khẩu số",
    desc: "Cây thành viên, quan hệ hộ gia đình và hồ sơ cư trú theo ngày VN.",
    visual: "household",
  },
  {
    domainClass: "dom-bill",
    icon: "invoice",
    title: "Bảng thu tự động",
    desc: "Phí dịch vụ & quản lý theo m², phân bổ ưu tiên, chống ghi thu trùng.",
    visual: "chart",
  },
  {
    domainClass: "dom-pay",
    icon: "mapPin",
    title: "Cổng cư dân",
    desc: "Căn hộ của tôi trên mô hình tòa nhà, hóa đơn và quỹ tự nguyện.",
    visual: "portal",
  },
];

function FeatureVisual({ type }) {
  if (type === "grid") {
    return (
      <div className="showcase-mini-grid" aria-hidden="true">
        {["occupied", "vacant", "occupied", "maint", "vacant", "occupied", "occupied", "vacant", "maint", "occupied", "vacant", "occupied"].map(
          (cell, i) => (
            <span key={i} className={`showcase-unit-cell tone-${cell}`} />
          ),
        )}
      </div>
    );
  }
  if (type === "household") {
    return (
      <div className="showcase-mini-household" aria-hidden="true">
        <Avatar name="Chủ hộ" size={32} />
        <Avatar name="Thành viên" size={32} />
        <Avatar name="Cư dân" size={32} />
        <span className="showcase-id-chip">
          <Icon name="idCard" size={14} />
          Hồ sơ hộ
        </span>
      </div>
    );
  }
  if (type === "chart") {
    return (
      <div className="showcase-mini-chart" aria-hidden="true">
        {[42, 68, 55, 80, 72].map((h, i) => (
          <span key={i} style={{ height: `${h}%` }} />
        ))}
        <span className="showcase-chart-badge">Hóa đơn tháng này</span>
      </div>
    );
  }
  return (
    <div className="showcase-mini-phone" aria-hidden="true">
      <span className="showcase-phone-notch" />
      <span className="showcase-phone-row">
        <Icon name="message" size={12} />
        Phản ánh &amp; kiến nghị
      </span>
      <span className="showcase-phone-row soft">
        <Icon name="bell" size={12} />
        Thông báo từ BQT
      </span>
    </div>
  );
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const usernameRef = useRef(null);

  const [towerFloor, setTowerFloor] = useState(12);
  const [authOpen, setAuthOpen] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function openAuth(register = false) {
    setError("");
    setMessage("");
    setIsRegisterMode(register);
    setAuthOpen(true);
    setTimeout(() => usernameRef.current?.focus(), 50);
  }

  function closeAuth() {
    if (busy) return;
    setAuthOpen(false);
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
          "Đã gửi yêu cầu. Ban quản trị chỉ cần duyệt tài khoản này trong mục Tài khoản cư dân.",
        );
        setIsRegisterMode(false);
        setPassword("");
        setRoomNumber("");
        setFullName("");
        setBirthDate("");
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
    <div className="showcase-landing">
      <header className="showcase-floating-bar" aria-label="Điều hướng BlueMoon SE09">
        <a href="#hero" className="brand-lockup">
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">BlueMoon</span>
            <span className="brand-code">v2.0</span>
          </span>
        </a>

        <div className="showcase-bar-actions">
          <ThemeToggle className="secondary icon-only" />
          <button type="button" className="sm" onClick={() => openAuth(false)}>
            Đăng nhập hệ thống
          </button>
        </div>
      </header>

      <div id="hero" className="showcase-hero-grid">
        <div className="showcase-hero-copy">
          <span className="showcase-eyebrow">
            <Icon name="sparkles" size={14} />
            Giải pháp quản lý chung cư thế hệ mới
          </span>
          <h1 className="showcase-headline">
            Nền tảng quản trị chung cư &amp; cư dân trực quan
          </h1>
          <p className="showcase-lead">
            Số hoá vận hành, tài chính và hồ sơ cư trú — mô hình tòa nhà 3D, biểu phí
            trên m² và cổng cư dân trong một không gian làm việc thống nhất.
          </p>

          <div className="showcase-hero-ctas">
            <button type="button" onClick={() => openAuth(false)}>
              <Icon name="arrowRight" size={16} />
              Khám phá ngay
            </button>
            <button type="button" className="secondary" onClick={() => openAuth(true)}>
              <Icon name="userPlus" size={16} />
              Cư dân đăng ký
            </button>
          </div>

          <div className="showcase-role-pills">
            {ROLE_PILLS.map((pill) => (
              <span key={pill.label} className={`domain-pill ${pill.className}`}>
                <Icon name={pill.icon} size={13} />
                {pill.label}
              </span>
            ))}
          </div>

          <ShowcaseMetrics />
        </div>

        <div id="tower" className="showcase-tower-stage">
          <div className="showcase-tower-badges">
            <span className="showcase-float-badge sky">
              <Icon name="cube" size={13} />
              3D Digital Twin
            </span>
            <span className="showcase-float-badge indigo">
              <span className="status-dot" />
              Minh hoạ
            </span>
          </div>
          <IsoTower
            floors={14}
            activeFloor={towerFloor}
            onHoverFloor={setTowerFloor}
            callout={{
              title: `Tầng ${towerFloor}`,
              lines: ["Sơ đồ mặt bằng", "Minh hoạ toà nhà"],
            }}
          />
        </div>
      </div>

      <section id="features" className="showcase-features-section" aria-label="Tính năng nổi bật">
        <div className="showcase-pillars-grid">
          {FEATURE_CARDS.map((item) => (
            <article key={item.title} className={`showcase-feature-card ${item.domainClass} lift`}>
              <FeatureVisual type={item.visual} />
              <ShowcaseFeatureCopy
                title={item.title}
                desc={item.desc}
                icon={item.icon}
                domainClass={item.domainClass}
              />
            </article>
          ))}
        </div>
      </section>

      {authOpen && (
        <div
          className="modal-backdrop showcase-auth-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAuth();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") closeAuth();
          }}
        >
          <form className="modal-card auth-dock-card" onSubmit={onSubmit}>
            <div className="auth-mode-tabs" role="tablist" aria-label="Chế độ xác thực">
              <button
                type="button"
                role="tab"
                aria-selected={!isRegisterMode}
                className={!isRegisterMode ? "active" : ""}
                disabled={busy}
                onClick={() => {
                  setError("");
                  setMessage("");
                  setIsRegisterMode(false);
                }}
              >
                <Icon name="key" size={15} />
                Đăng nhập
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isRegisterMode}
                className={isRegisterMode ? "active" : ""}
                disabled={busy}
                onClick={() => {
                  setError("");
                  setMessage("");
                  setIsRegisterMode(true);
                }}
              >
                <Icon name="userPlus" size={15} />
                Cư dân đăng ký
              </button>
            </div>

            <div className="auth-form-head">
              <span className="domain-icon-box dom-apt" aria-hidden="true">
                <Icon name={isRegisterMode ? "idCard" : "key"} size={18} />
              </span>
              <div>
                <h2 id="auth-title">
                  {isRegisterMode ? "Đăng ký tài khoản cư dân" : "Đăng nhập hệ thống"}
                </h2>
                <small>BlueMoon SE09 · Phân quyền theo vai trò</small>
              </div>
              <button type="button" className="ghost icon-only" aria-label="Đóng" onClick={closeAuth}>
                <Icon name="close" size={18} />
              </button>
            </div>

            <p className="muted auth-form-lead">
              {isRegisterMode
                ? "Nhập đúng số phòng, họ tên và ngày sinh đã khai báo với Ban quản trị để gửi yêu cầu duyệt tài khoản."
                : "Dành cho thành viên Ban quản trị và cư dân đã được duyệt tài khoản."}
            </p>

            {error && (
              <p className="error" role="alert">
                <Icon name="alert" size={18} />
                {error}
              </p>
            )}
            {message && (
              <p className="ok" role="status">
                <Icon name="check" size={18} />
                {message}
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
                ref={usernameRef}
                name="username"
                autoComplete="username"
                placeholder={isRegisterMode ? "Nhập tên đăng nhập" : "Tên đăng nhập"}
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
                placeholder={isRegisterMode ? "Tối thiểu 6 ký tự" : "Mật khẩu"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={isRegisterMode ? 6 : undefined}
              />
            </label>

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy
                ? "Đang xử lý…"
                : isRegisterMode
                  ? "Gửi yêu cầu duyệt"
                  : "Vào không gian làm việc"}
              {!busy && <Icon name="arrowRight" size={16} />}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function ShowcaseMetrics() {
  return (
    <div className="showcase-metrics">
      {SHOWCASE_METRICS.map((m) => (
        <div key={m.label} className={`showcase-metric-chip tone-${m.tone}`}>
          <Icon name={m.icon} size={15} />
          <span>
            <strong>{m.value}</strong>
            <small>{m.label}</small>
          </span>
        </div>
      ))}
    </div>
  );
}

function ShowcaseFeatureCopy({ title, desc, icon, domainClass }) {
  return (
    <>
      <span className={`domain-icon-box ${domainClass}`}>
        <Icon name={icon} size={18} />
      </span>
      <h3>{title}</h3>
      <p className="muted">{desc}</p>
    </>
  );
}
