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
      width="30"
      height="30"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#0F6A73" />
      <path
        d="M22.5 7.5a3.5 3.5 0 1 0 3.2 4.9 2.7 2.7 0 0 1-3.2-4.9Z"
        fill="#E5F3F3"
        opacity="0.95"
      />
      <rect x="6" y="13" width="6" height="13" rx="1" fill="#F5F7FA" />
      <rect x="13" y="9" width="7" height="17" rx="1" fill="#F5F7FA" />
      <rect x="21" y="16" width="5" height="10" rx="1" fill="#F5F7FA" opacity="0.82" />
      <rect x="8" y="16" width="2" height="2" fill="#0F6A73" />
      <rect x="8" y="20" width="2" height="2" fill="#0F6A73" />
      <rect x="15" y="12" width="3" height="2" fill="#0F6A73" />
      <rect x="15" y="16" width="3" height="2" fill="#0F6A73" />
      <rect x="15" y="20" width="3" height="2" fill="#0F6A73" />
    </svg>
  );
}

const RESIDENT_GROUPS = [
  {
    label: "Tài khoản cư dân",
    items: [
      { to: "/", label: "Căn hộ của tôi", icon: "building", end: true },
      { to: "/profile", label: "Đổi mật khẩu", icon: "key" },
    ],
  },
];

function getStaffGroups(role) {
  const systemItems = [
    { to: "/profile", label: "Hồ sơ cá nhân", icon: "user" },
  ];
  if (role === "ADMIN") {
    systemItems.push(
      { to: "/accounts", label: "Tài khoản BQT", icon: "userPlus" },
      { to: "/audit-logs", label: "Nhật ký kiểm toán", icon: "shield" },
    );
  }
  return [
    {
      label: "Quản lý cư dân",
      items: [
        { to: "/", label: "Căn hộ", icon: "building", end: true },
        { to: "/residents", label: "Hộ và nhân khẩu", icon: "users" },
        { to: "/resident-accounts", label: "Tài khoản cư dân", icon: "key" },
      ],
    },
    {
      label: "Tài chính & Thu phí",
      items: [
        { to: "/fees-campaigns", label: "Đơn giá & Quỹ", icon: "coins" },
        { to: "/billing", label: "Bảng thu & Công nợ", icon: "receipt" },
        { to: "/payments", label: "Thu phí & Ủng hộ", icon: "wallet" },
        { to: "/reports", label: "Báo cáo & Lịch sử", icon: "chart" },
      ],
    },
    {
      label: "Hệ thống",
      items: systemItems,
    },
  ];
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}`;
  const [openedAtRoute, setOpenedAtRoute] = useState(null);
  const drawerOpen = openedAtRoute === routeKey;

  const navGroups =
    user.role === "RESIDENT" ? RESIDENT_GROUPS : getStaffGroups(user.role);
  const allNavItems = navGroups.flatMap((group) => group.items);
  const currentNav =
    allNavItems.find((item) =>
      item.end
        ? location.pathname === item.to
        : location.pathname.startsWith(item.to),
    ) || allNavItems[0];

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
      <header className="mobile-bar no-print">
        <NavLink to="/" className="brand-lockup" end>
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">BlueMoon</span>
            <span className="brand-code">SE09</span>
          </span>
        </NavLink>
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Mở menu điều hướng"
          aria-expanded={drawerOpen}
          onClick={() => setOpenedAtRoute(routeKey)}
        >
          <Icon name="menu" size={20} />
        </button>
      </header>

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
        <header className="workspace-topbar no-print">
          <div className="topbar-breadcrumb">
            <span>BlueMoon SE09</span>
            <span className="topbar-sep" aria-hidden="true">
              /
            </span>
            <strong>{currentNav?.label || "Tổng quan"}</strong>
          </div>
          <div className="topbar-meta">
            <span className="topbar-date">Ngày VN · {formatTodayVN()}</span>
          </div>
        </header>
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
