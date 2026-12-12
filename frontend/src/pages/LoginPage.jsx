import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { Icon } from "../components/ui/Icons.jsx";
import { PasswordInput } from "../components/ui/PasswordInput.jsx";
import { todayIsoDate } from "../utils/format.js";
import { BrandMark } from "../layouts/AppLayout.jsx";

const SHOWCASE_FLOORS = [
  {
    code: "T3",
    label: "Tầng 3",
    rooms: [{ room: "301", area: 95, members: 4, status: "Đã đối soát" }],
    totalArea: 95,
  },
  {
    code: "T2",
    label: "Tầng 2",
    rooms: [
      { room: "201", area: 82, members: 3, status: "Đã nộp đủ" },
      { room: "202", area: 54.5, members: 0, status: "Trống" },
    ],
    totalArea: 136.5,
  },
  {
    code: "T1",
    label: "Tầng 1",
    rooms: [
      { room: "101", area: 75.5, members: 2, status: "Tạm vắng 1" },
      { room: "102", area: 68, members: 2, status: "Thường trú" },
    ],
    totalArea: 143.5,
  },
  {
    code: "TG",
    label: "Tầng G",
    rooms: [{ room: "050", area: 60, members: 3, status: "Mẫu chuẩn" }],
    totalArea: 60,
  },
];

const SHOWCASE_TABS = [
  {
    id: "building",
    label: "Tòa nhà & Căn hộ",
    icon: "building",
    domainClass: "dom-apt",
  },
  {
    id: "residents",
    label: "Hộ & Nhân khẩu",
    icon: "users",
    domainClass: "dom-res",
  },
  {
    id: "billing",
    label: "Hóa đơn & Quỹ",
    icon: "invoice",
    domainClass: "dom-bill",
  },
  {
    id: "portal",
    label: "Cổng cư dân",
    icon: "mapPin",
    domainClass: "dom-sec",
  },
];

const SHOWCASE_PILLARS = [
  {
    domainClass: "dom-apt",
    icon: "floorPlan",
    tag: "Không gian căn hộ",
    title: "Mô hình tòa nhà trực quan",
    desc: "Chạm từng tầng để mở mặt bằng căn hộ, phân tích tỷ trọng diện tích m² và mật độ cư trú theo thời gian thực.",
  },
  {
    domainClass: "dom-res",
    icon: "users",
    tag: "Nhân khẩu & Cư trú",
    title: "Cây thành viên & biến động",
    desc: "Theo dõi Chủ hộ, quan hệ thành viên và lịch sử Thường trú, Tạm trú, Tạm vắng, Chuyển đi theo ngày hiệu lực VN.",
  },
  {
    domainClass: "dom-bill",
    icon: "receipt",
    tag: "Sổ cái tài chính",
    title: "Hóa đơn kỳ & Quỹ tự nguyện",
    desc: "Tính phí dịch vụ, quản lý tự động theo m²; tách bạch công nợ bắt buộc với các đợt vận động đóng góp tự nguyện.",
  },
  {
    domainClass: "dom-sec",
    icon: "shield",
    tag: "Cư dân & Kiểm toán",
    title: "Định vị căn hộ & lưu vết",
    desc: "Cư dân xem vị trí căn hộ trên toàn tòa nhà, thành viên hộ và biên lai; mọi thao tác BQT đều ghi nhật ký trước/sau.",
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const usernameRef = useRef(null);

  const [activeTab, setActiveTab] = useState("building");
  const [selectedFloorCode, setSelectedFloorCode] = useState("T1");
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const activeFloor =
    SHOWCASE_FLOORS.find((f) => f.code === selectedFloorCode) ||
    SHOWCASE_FLOORS[0];

  function switchMode(register, focusInput = false) {
    if (busy) return;
    if (isRegisterMode !== register) {
      setError("");
      setMessage("");
      setIsRegisterMode(register);
    }
    if (focusInput) {
      setTimeout(() => usernameRef.current?.focus(), 40);
    }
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
    <div className="showcase-landing">
      {/* Floating Top Showcase Navigation Bar */}
      <header
        className="showcase-floating-bar"
        aria-label="Điều hướng trang giới thiệu BlueMoon SE09"
      >
        <a href="#top-showcase" className="brand-lockup">
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">BlueMoon</span>
            <span className="brand-code">SE09</span>
          </span>
        </a>

        <nav className="showcase-nav-pills" aria-label="Mục lục tính năng">
          <a href="#top-showcase">Mô phỏng trực quan</a>
          <a href="#core-pillars">4 Phân hệ nghiệp vụ</a>
          <a
            href="#auth-dock"
            onClick={() => switchMode(true, true)}
          >
            Cư dân tự đăng ký
          </a>
        </nav>

        <div className="row-actions">
          <button
            type="button"
            className="secondary"
            style={{ minHeight: 35, padding: "0 12px", fontSize: "0.83rem" }}
            onClick={() => switchMode(true, true)}
          >
            <Icon name="userPlus" size={15} />
            <span>Đăng ký cư dân</span>
          </button>
          <button
            type="button"
            style={{ minHeight: 35, padding: "0 14px", fontSize: "0.83rem" }}
            onClick={() => switchMode(false, true)}
          >
            <Icon name="key" size={15} />
            <span>Đăng nhập</span>
          </button>
        </div>
      </header>

      {/* Side-by-Side Hero: Interactive Whole-App Showcase + Auth Dock */}
      <div id="top-showcase" className="showcase-hero-grid">
        <section
          className="showcase-stage-card"
          aria-label="Trải nghiệm tổng quan hệ thống BlueMoon"
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="row-actions" style={{ gap: "8px" }}>
              <span className="domain-pill dom-apt">
                <Icon name="building" size={13} />
                Không gian căn hộ
              </span>
              <span className="domain-pill dom-res">
                <Icon name="users" size={13} />
                Hộ &amp; Nhân khẩu
              </span>
              <span className="domain-pill dom-bill">
                <Icon name="invoice" size={13} />
                Bảng thu &amp; Quỹ
              </span>
              <span className="domain-pill dom-sec">
                <Icon name="shield" size={13} />
                RBAC &amp; Kiểm toán
              </span>
            </div>

            <h1 className="showcase-headline">
              Nền tảng quản trị tòa nhà, cư trú và tài chính chung cư trực quan
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: "0.95rem", maxWidth: "66ch" }}>
              Một điểm chạm duy nhất kết nối Ban quản trị, Kế toán, Thủ quỹ và Cư
              dân — mô phỏng mặt bằng tầng theo diện tích căn hộ, đối soát hóa đơn
              kỳ chính xác tới từng đồng và lưu vết kiểm toán toàn diện.
            </p>
          </div>

          {/* Interactive 4-Domain Live Preview Tabs */}
          <div
            className="showcase-interactive-tabs"
            role="tablist"
            aria-label="Xem nhanh các phân hệ"
          >
            {SHOWCASE_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`showcase-tab-btn ${tab.domainClass}${selected ? " active" : ""}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <Icon name={tab.icon} size={16} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Interactive Visual Stage */}
          <div className="showcase-preview-window">
            {activeTab === "building" && (
              <div className="two-col" style={{ alignItems: "stretch", gap: "16px" }}>
                <div>
                  <div
                    className="row-actions"
                    style={{ justifyContent: "space-between", marginBottom: "10px" }}
                  >
                    <strong style={{ color: "#ffffff", fontSize: "0.92rem" }}>
                      Mặt cắt tòa nhà BlueMoon (Chạm từng tầng)
                    </strong>
                    <span className="mono" style={{ fontSize: "0.75rem", color: "#99f6e4" }}>
                      435 m² sàn
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                    {SHOWCASE_FLOORS.map((fl) => (
                      <button
                        key={fl.code}
                        type="button"
                        className={`floor-slab${fl.code === activeFloor.code ? " is-selected" : ""}`}
                        onClick={() => setSelectedFloorCode(fl.code)}
                      >
                        <span className="floor-tag">
                          <strong>{fl.label}</strong>
                          <span>{fl.rooms.length} căn hộ</span>
                        </span>
                        <span className="floor-windows">
                          {fl.rooms.map((r) => (
                            <span key={r.room} className="floor-window">
                              P.{r.room}
                            </span>
                          ))}
                        </span>
                        <span className="floor-area-chip">{fl.totalArea} m²</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    background: "rgba(255, 255, 255, 0.96)",
                    color: "var(--text-primary)",
                    borderRadius: "14px",
                    padding: "16px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: "12px",
                  }}
                >
                  <div>
                    <div
                      className="row-actions"
                      style={{ justifyContent: "space-between", marginBottom: "8px" }}
                    >
                      <span className="domain-pill dom-apt">
                        <Icon name="layers" size={13} />
                        Chi tiết {activeFloor.label}
                      </span>
                      <strong className="mono" style={{ fontSize: "0.86rem" }}>
                        {Math.round((activeFloor.totalArea / 435) * 100)}% diện tích tòa
                      </strong>
                    </div>
                    <div className="analytics-meter-track" style={{ marginBottom: "12px" }}>
                      <div
                        className="analytics-meter-fill"
                        style={{
                          width: `${Math.round((activeFloor.totalArea / 435) * 100)}%`,
                          background: "linear-gradient(90deg, #0d9488, #0284c7)",
                        }}
                      />
                    </div>
                    <div style={{ display: "grid", gap: "8px" }}>
                      {activeFloor.rooms.map((rm) => (
                        <div
                          key={rm.room}
                          className="lit-lift dom-apt"
                          style={{
                            padding: "10px 12px",
                            borderRadius: "11px",
                            background: "#f4fbfa",
                            border: "1px solid var(--dom-apt-border)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                          }}
                        >
                          <div className="row-actions">
                            <span className="room-badge">P.{rm.room}</span>
                            <span style={{ fontSize: "0.83rem" }}>
                              <strong>{rm.area} m²</strong> · {rm.members} nhân khẩu
                            </span>
                          </div>
                          <span className="status-badge tone-positive">{rm.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <small style={{ margin: 0 }}>
                    Mỗi căn hộ được mô phỏng theo mặt bằng diện tích thực để tính phí dịch vụ &amp; quản lý.
                  </small>
                </div>
              </div>
            )}

            {activeTab === "residents" && (
              <div className="two-col" style={{ gap: "14px" }}>
                <div
                  style={{
                    background: "rgba(255,255,255,0.96)",
                    color: "var(--text-primary)",
                    borderRadius: "14px",
                    padding: "16px",
                  }}
                >
                  <div className="row-actions" style={{ justifyContent: "space-between", marginBottom: "10px" }}>
                    <span className="domain-pill dom-res">
                      <Icon name="crown" size={13} />
                      Hộ gia đình P.050 · 60 m²
                    </span>
                    <span className="status-badge tone-positive">
                      <span className="status-dot" />3 thành viên
                    </span>
                  </div>
                  <div style={{ display: "grid", gap: "8px" }}>
                    {[
                      { name: "Nguyễn Văn An", rel: "Chủ hộ", icon: "crown", status: "Thường trú", tone: "positive" },
                      { name: "Trần Thị Bình", rel: "Vợ/chồng", icon: "heart", status: "Thường trú", tone: "positive" },
                      { name: "Nguyễn Minh Khôi", rel: "Con", icon: "user", status: "Thường trú", tone: "info" },
                    ].map((m) => (
                      <div
                        key={m.name}
                        className="lit-lift dom-res"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "8px 11px",
                          borderRadius: "10px",
                          background: "#f8fbff",
                          border: "1px solid var(--dom-res-border)",
                        }}
                      >
                        <span className="row-actions">
                          <span className="domain-icon-box dom-res" style={{ width: 28, height: 28, borderRadius: 8 }}>
                            <Icon name={m.icon} size={14} />
                          </span>
                          <span>
                            <strong style={{ fontSize: "0.85rem", display: "block" }}>{m.name}</strong>
                            <small>{m.rel}</small>
                          </span>
                        </span>
                        <span className={`status-badge tone-${m.tone}`}>{m.status}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "10px" }}>
                  <h3 style={{ color: "#ffffff", margin: 0 }}>
                    Quản lý vòng đời cư trú chính xác theo ngày VN
                  </h3>
                  <p style={{ color: "rgba(226,238,248,0.82)", fontSize: "0.86rem", margin: 0 }}>
                    Tự động đồng bộ trạng thái hiệu lực (Thường trú, Tạm trú, Tạm vắng, Chuyển đến, Chuyển đi), kiểm soát duy nhất 1 Chủ hộ đang cư trú và xuất danh sách Excel tức thì.
                  </p>
                  <div className="row-actions">
                    <span className="status-badge tone-positive">Thường trú</span>
                    <span className="status-badge tone-info">Tạm trú</span>
                    <span className="status-badge tone-warning">Tạm vắng</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "billing" && (
              <div className="two-col" style={{ gap: "14px" }}>
                <div
                  className="invoice-ticket-card"
                  style={{ color: "var(--text-primary)" }}
                >
                  <div className="row-actions" style={{ justifyContent: "space-between", marginBottom: "10px" }}>
                    <div className="row-actions">
                      <span className="room-badge">P.050</span>
                      <strong style={{ fontSize: "0.88rem" }}>Phiếu báo phí kỳ 2026-12</strong>
                    </div>
                    <span className="status-badge tone-positive">
                      <span className="status-dot" />
                      Đã nộp đủ
                    </span>
                  </div>
                  <div style={{ display: "grid", gap: "6px", fontSize: "0.84rem" }}>
                    <div className="row-actions" style={{ justifyContent: "space-between" }}>
                      <span>Phí dịch vụ (60 m² × 6.000 đ)</span>
                      <strong className="mono">360.000 đ</strong>
                    </div>
                    <div className="row-actions" style={{ justifyContent: "space-between" }}>
                      <span>Phí quản lý (60 m² × 7.500 đ)</span>
                      <strong className="mono">450.000 đ</strong>
                    </div>
                    <div
                      className="row-actions"
                      style={{
                        justifyContent: "space-between",
                        paddingTop: "8px",
                        borderTop: "1px dashed var(--border-strong)",
                      }}
                    >
                      <strong>Tổng nghĩa vụ bắt buộc</strong>
                      <strong className="mono" style={{ color: "var(--dom-bill)", fontSize: "1.02rem" }}>
                        810.000 đ
                      </strong>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "10px" }}>
                  <div className="row-actions">
                    <span className="domain-pill dom-pay">
                      <Icon name="heart" size={13} />
                      Quỹ Khuyến học · Tự nguyện
                    </span>
                  </div>
                  <h3 style={{ color: "#ffffff", margin: 0 }}>
                    Phân bổ ưu tiên dịch vụ &amp; chống ghi thu trùng
                  </h3>
                  <p style={{ color: "rgba(226,238,248,0.82)", fontSize: "0.86rem", margin: 0 }}>
                    Mỗi giao dịch thu phí và đóng góp đều gắn khóa Idempotency UUIDv4, cấp biên lai in A4/A5 chuẩn xác và tách riêng quỹ tự nguyện khỏi công nợ kỳ.
                  </p>
                </div>
              </div>
            )}

            {activeTab === "portal" && (
              <div className="two-col" style={{ gap: "14px", alignItems: "center" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                  <div className="floor-slab">
                    <span className="floor-tag">
                      <strong>Tầng 2</strong>
                      <span>2 căn</span>
                    </span>
                    <span className="floor-windows">
                      <span className="floor-window">P.201</span>
                      <span className="floor-window">P.202</span>
                    </span>
                  </div>
                  <div className="floor-slab is-my-floor">
                    <span className="floor-tag">
                      <strong>Tầng G</strong>
                      <span>Căn của tôi</span>
                    </span>
                    <span className="floor-windows">
                      <span className="floor-window is-my-unit">
                        <Icon name="mapPin" size={12} /> P.050 · Nguyễn Văn An
                      </span>
                    </span>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <h3 style={{ color: "#ffffff", margin: 0 }}>
                    Cổng &ldquo;Căn hộ của tôi&rdquo; dành riêng từng hộ cư dân
                  </h3>
                  <p style={{ color: "rgba(226,238,248,0.82)", fontSize: "0.86rem", margin: 0 }}>
                    Định vị nổi bật căn hộ của cư dân ngay trên mô hình tòa nhà, hiển thị thành viên hộ (tự động che bảo mật CCCD) cùng toàn bộ hóa đơn, biên lai và quỹ đóng góp.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Sticky Side-by-Side Auth Card */}
        <aside id="auth-dock" className="sticky-visual-col" aria-label="Cổng đăng nhập và đăng ký">
          <form className="auth-card lit-lift" onSubmit={onSubmit}>
            <div
              role="tablist"
              aria-label="Chế độ xác thực"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "4px",
                padding: "4px",
                marginBottom: "var(--space-5)",
                background: "var(--bg-raised)",
                border: "1px solid var(--border-hairline)",
                borderRadius: "12px",
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isRegisterMode}
                className={!isRegisterMode ? "" : "ghost"}
                disabled={busy}
                onClick={() => switchMode(false)}
                style={{ minHeight: 36, borderRadius: "9px" }}
              >
                <Icon name="key" size={15} />
                <span>Đăng nhập</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isRegisterMode}
                className={isRegisterMode ? "" : "ghost"}
                disabled={busy}
                onClick={() => switchMode(true)}
                style={{ minHeight: 36, borderRadius: "9px" }}
              >
                <Icon name="userPlus" size={15} />
                <span>Cư dân đăng ký</span>
              </button>
            </div>

            <div className="row-actions" style={{ marginBottom: "6px" }}>
              <span className={`domain-icon-box ${isRegisterMode ? "dom-res" : "dom-apt"}`}>
                <Icon name={isRegisterMode ? "idCard" : "shield"} size={18} />
              </span>
              <div>
                <h2 style={{ fontSize: "1.22rem", margin: 0 }}>
                  {isRegisterMode ? "Đăng ký tài khoản cư dân" : "Đăng nhập hệ thống"}
                </h2>
                <small>BlueMoon SE09 · Phân quyền theo vai trò</small>
              </div>
            </div>

            <p className="muted" style={{ fontSize: "0.86rem", marginBottom: "var(--space-4)" }}>
              {isRegisterMode
                ? "Nhập đúng số phòng, họ tên và ngày sinh đã khai báo với Ban quản trị để gửi yêu cầu duyệt tài khoản."
                : "Dành cho Ban quản trị, Kế toán, Thủ quỹ và Cư dân đã được duyệt tài khoản."}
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
                ref={usernameRef}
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
              <button type="submit" disabled={busy} style={{ width: "100%", minHeight: 42 }}>
                {busy
                  ? "Đang xử lý…"
                  : isRegisterMode
                    ? "Gửi yêu cầu duyệt"
                    : "Vào không gian làm việc"}
                {!busy && <Icon name="arrowRight" size={16} />}
              </button>
            </div>
          </form>
        </aside>
      </div>

      {/* Concise 4-Pillar Whole-App Capability Showcase */}
      <section id="core-pillars" aria-label="Bốn trụ cột nghiệp vụ của BlueMoon SE09">
        <div className="showcase-pillars-grid">
          {SHOWCASE_PILLARS.map((item) => (
            <article
              key={item.title}
              className={`showcase-feature-card ${item.domainClass}`}
            >
              <div className="row-actions" style={{ justifyContent: "space-between" }}>
                <span className={`domain-icon-box ${item.domainClass}`}>
                  <Icon name={item.icon} size={19} />
                </span>
                <span className={`domain-pill ${item.domainClass}`}>{item.tag}</span>
              </div>
              <h3 style={{ margin: 0, fontSize: "1.02rem" }}>{item.title}</h3>
              <p className="muted" style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.55 }}>
                {item.desc}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
