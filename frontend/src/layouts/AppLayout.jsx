import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { Icon } from "../components/ui/Icons.jsx";
import { formatRole, todayIsoDate } from "../utils/format.js";

function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatTodayVN() {
  const iso = todayIsoDate();
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

export function BrandMark() {
  return (
    <svg
      className="brand-mark"
      xmlns="http://www.w3.org/2000/svg"
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bmGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#bmGrad)" />
      <path
        d="M22.8 7.2a3.5 3.5 0 1 0 3.2 4.9 2.7 2.7 0 0 1-3.2-4.9Z"
        fill="#FEF3C7"
        opacity="0.95"
      />
      <rect x="6" y="13" width="6" height="13" rx="1.2" fill="#F8FAFC" />
      <rect x="13" y="8.5" width="7" height="17.5" rx="1.2" fill="#FFFFFF" />
      <rect x="21" y="15.5" width="5" height="10.5" rx="1.2" fill="#E2E8F0" opacity="0.9" />
      <rect x="8" y="16" width="2" height="2" rx="0.4" fill="#0D9488" />
      <rect x="8" y="20" width="2" height="2" rx="0.4" fill="#0D9488" />
      <rect x="15" y="11.5" width="3" height="2" rx="0.4" fill="#0369A1" />
      <rect x="15" y="15.5" width="3" height="2" rx="0.4" fill="#0369A1" />
      <rect x="15" y="19.5" width="3" height="2" rx="0.4" fill="#F59E0B" />
    </svg>
  );
}

const RESIDENT_GROUPS = [
  {
    id: "my-home",
    label: "Căn hộ của tôi",
    icon: "building",
    domainClass: "dom-apt",
    items: [
      {
        to: "/",
        label: "Tòa nhà, Thành viên & Hóa đơn",
        shortLabel: "Căn hộ của tôi",
        desc: "Vị trí căn hộ, nhân khẩu hộ & nghĩa vụ phí",
        icon: "building",
        domainClass: "dom-apt",
        end: true,
      },
    ],
  },
  {
    id: "resident-security",
    label: "Tài khoản & Bảo mật",
    icon: "key",
    domainClass: "dom-sec",
    items: [
      {
        to: "/profile",
        label: "Đổi mật khẩu",
        shortLabel: "Đổi mật khẩu",
        desc: "Cập nhật mật khẩu bảo vệ tài khoản cư dân",
        icon: "lock",
        domainClass: "dom-sec",
      },
    ],
  },
];

function getStaffGroups(role) {
  const systemItems = [
    {
      to: "/profile",
      label: "Hồ sơ cá nhân",
      shortLabel: "Hồ sơ cá nhân",
      desc: "Thông tin liên hệ & đổi mật khẩu",
      icon: "user",
      domainClass: "dom-sec",
    },
  ];
  if (role === "ADMIN") {
    systemItems.push(
      {
        to: "/accounts",
        label: "Tài khoản BQT",
        shortLabel: "Tài khoản BQT",
        desc: "Cấp tài khoản & phân quyền nhân sự",
        icon: "userPlus",
        domainClass: "dom-sec",
      },
      {
        to: "/audit-logs",
        label: "Nhật ký kiểm toán",
        shortLabel: "Nhật ký kiểm toán",
        desc: "Lưu vết biến động trước/sau toàn hệ thống",
        icon: "shield",
        domainClass: "dom-sec",
      },
    );
  }
  return [
    {
      id: "space-residents",
      label: "Không gian & Cư dân",
      icon: "building",
      domainClass: "dom-apt",
      items: [
        {
          to: "/",
          label: "Căn hộ",
          shortLabel: "Căn hộ",
          desc: "Mô hình tòa nhà, mặt bằng tầng & diện tích",
          icon: "building",
          domainClass: "dom-apt",
          end: true,
        },
        {
          to: "/residents",
          label: "Hộ và nhân khẩu",
          shortLabel: "Hộ & Nhân khẩu",
          desc: "Thành viên hộ gia đình & lịch sử cư trú",
          icon: "users",
          domainClass: "dom-res",
        },
        {
          to: "/resident-accounts",
          label: "Tài khoản cư dân",
          shortLabel: "TK Cư dân",
          desc: "Duyệt đăng ký & cấp thẻ truy cập hộ",
          icon: "idCard",
          domainClass: "dom-res",
        },
      ],
    },
    {
      id: "finance-billing",
      label: "Tài chính & Quỹ",
      icon: "receipt",
      domainClass: "dom-bill",
      items: [
        {
          to: "/billing",
          label: "Bảng thu & Công nợ",
          shortLabel: "Bảng thu & Công nợ",
          desc: "Phát hành hóa đơn kỳ & đối soát nợ",
          icon: "invoice",
          domainClass: "dom-bill",
        },
        {
          to: "/payments",
          label: "Thu phí & Ủng hộ",
          shortLabel: "Thu phí & Ủng hộ",
          desc: "Bàn thu ngân phí bắt buộc & quỹ tự nguyện",
          icon: "wallet",
          domainClass: "dom-pay",
        },
        {
          to: "/fees-campaigns",
          label: "Đơn giá & Quỹ",
          shortLabel: "Đơn giá & Quỹ",
          desc: "Biểu giá dịch vụ/m² & đợt vận động",
          icon: "coins",
          domainClass: "dom-pay",
        },
        {
          to: "/reports",
          label: "Báo cáo & Lịch sử",
          shortLabel: "Báo cáo & Lịch sử",
          desc: "Phân tích cơ cấu thu & tra cứu chứng từ",
          icon: "pieChart",
          domainClass: "dom-rep",
        },
      ],
    },
    {
      id: "system-admin",
      label: "Hệ thống",
      icon: "shield",
      domainClass: "dom-sec",
      items: systemItems,
    },
  ];
}

function isItemActive(item, pathname) {
  return item.end ? pathname === item.to : pathname.startsWith(item.to);
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}`;
  const [openedAtRoute, setOpenedAtRoute] = useState(null);
  const drawerOpen = openedAtRoute === routeKey;

  const navGroups =
    user.role === "RESIDENT" ? RESIDENT_GROUPS : getStaffGroups(user.role);
  const activeGroup =
    navGroups.find((g) =>
      g.items.some((item) => isItemActive(item, location.pathname)),
    ) || navGroups[0];
  const currentNav =
    activeGroup.items.find((item) => isItemActive(item, location.pathname)) ||
    activeGroup.items[0];

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpenedAtRoute(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="app-shell">
      {/* Floating Categorized Glass Navigation Dock */}
      <div className="floating-nav-wrap no-print">
        <header className="floating-navbar" aria-label="Thanh điều hướng nổi">
          <div className="row-actions" style={{ gap: "10px" }}>
            <button
              type="button"
              className="secondary mobile-menu-trigger"
              aria-label="Mở menu điều hướng"
              aria-expanded={drawerOpen}
              onClick={() => setOpenedAtRoute(routeKey)}
            >
              <Icon name="menu" size={18} />
            </button>
            <NavLink to="/" className="brand-lockup" end>
              <BrandMark />
              <span className="brand-text">
                <span className="brand-name">BlueMoon</span>
                <span className="brand-code">SE09</span>
              </span>
            </NavLink>
          </div>

          <nav
            className="floating-categories"
            aria-label="Danh mục chức năng chính"
          >
            {navGroups.map((group) => {
              const groupActive = group.id === activeGroup.id;
              const primaryItem = group.items[0];
              if (group.items.length === 1) {
                return (
                  <NavLink
                    key={group.id}
                    to={primaryItem.to}
                    end={primaryItem.end}
                    className={`nav-cat-trigger ${group.domainClass}${groupActive ? " active" : ""}`}
                  >
                    {groupActive && <span className="nav-cat-dot" aria-hidden="true" />}
                    <Icon name={group.icon} size={16} />
                    <span>{group.label}</span>
                  </NavLink>
                );
              }
              return (
                <div
                  key={group.id}
                  className={`nav-cat-group ${group.domainClass}`}
                >
                  <NavLink
                    to={primaryItem.to}
                    end={primaryItem.end}
                    className={`nav-cat-trigger ${group.domainClass}${groupActive ? " active" : ""}`}
                  >
                    {groupActive && <span className="nav-cat-dot" aria-hidden="true" />}
                    <Icon name={group.icon} size={16} />
                    <span>{group.label}</span>
                    <Icon name="chevronDown" size={14} />
                  </NavLink>
                  <div className="nav-cat-popover" role="menu">
                    {group.items.map((item) => {
                      const active = isItemActive(item, location.pathname);
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.end}
                          className={`nav-popover-link ${item.domainClass}${active ? " active" : ""}`}
                        >
                          <span className={`domain-icon-box ${item.domainClass}`} style={{ width: 32, height: 32, borderRadius: 9 }}>
                            <Icon name={item.icon} size={16} />
                          </span>
                          <span>
                            <span>{item.label}</span>
                            <span className="nav-popover-desc">{item.desc}</span>
                          </span>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>

          <div className="floating-user-cluster">
            <span className="topbar-date" title="Ngày nghiệp vụ Việt Nam">
              <Icon name="calendar" size={14} />
              <span>{formatTodayVN()}</span>
            </span>
            <NavLink
              to="/profile"
              className="floating-user-pill"
              title="Hồ sơ & bảo mật tài khoản"
            >
              <span className="user-avatar" aria-hidden="true">
                {getInitials(user.fullName || user.username)}
              </span>
              <span className="floating-user-meta">
                <span className="floating-user-name">{user.fullName}</span>
                <span className="floating-user-role">
                  {formatRole(user.role)}
                </span>
              </span>
            </NavLink>
            <button
              type="button"
              className="secondary floating-logout-btn"
              onClick={logout}
              title="Đăng xuất"
            >
              <Icon name="logout" size={15} />
              <span>Thoát</span>
            </button>
          </div>
        </header>

        {/* Contextual Sub-Bar for Active Category */}
        {activeGroup.items.length > 1 && (
          <div className={`floating-subbar ${activeGroup.domainClass}`}>
            <div className="subbar-links" role="navigation" aria-label={`Phân mục ${activeGroup.label}`}>
              {activeGroup.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `subbar-pill ${item.domainClass}${isActive ? " active" : ""}`
                  }
                >
                  <Icon name={item.icon} size={15} />
                  <span>{item.shortLabel || item.label}</span>
                </NavLink>
              ))}
            </div>
            <span className="hint mono" style={{ fontSize: "0.76rem" }}>
              {activeGroup.label} / <strong style={{ color: "var(--text-primary)" }}>{currentNav?.label}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div
          className="sidebar-backdrop no-print"
          aria-hidden="true"
          onClick={() => setOpenedAtRoute(null)}
        />
      )}

      <aside
        className={`sidebar no-print${drawerOpen ? " open" : ""}`}
        aria-label="Điều hướng chính"
      >
        <div className="sidebar-header">
          <NavLink
            to="/"
            className="brand-lockup"
            end
            onClick={() => setOpenedAtRoute(null)}
          >
            <BrandMark />
            <span className="brand-text">
              <span className="brand-name">BlueMoon</span>
              <span className="brand-code">SE09</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="ghost sidebar-close"
            aria-label="Đóng menu điều hướng"
            onClick={() => setOpenedAtRoute(null)}
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navGroups.map((group) => (
            <div key={group.label} className="nav-group">
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setOpenedAtRoute(null)}
                  className={({ isActive }) =>
                    isActive ? "nav-item active" : "nav-item"
                  }
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-row">
            <span className="user-avatar" aria-hidden="true">
              {getInitials(user.fullName || user.username)}
            </span>
            <div className="sidebar-user">
              <span className="sidebar-user-name" title={user.fullName}>
                {user.fullName}
              </span>
              <span className="sidebar-user-role">
                {formatRole(user.role)}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="secondary sidebar-logout"
            onClick={logout}
          >
            <Icon name="logout" size={16} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="workspace-wrap">
        <div className="workspace">
          <main className="main">
            {user.mustChangePassword && (
              <p className="error no-print" role="alert">
                Bạn đang đăng nhập bằng mật khẩu tạm thời sau khi khôi phục. Vui
                lòng vào mục{" "}
                <NavLink to="/profile">
                  <strong>Đổi mật khẩu</strong>
                </NavLink>{" "}
                để đặt mật khẩu mới.
              </p>
            )}
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
