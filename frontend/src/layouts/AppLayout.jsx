import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { Icon } from "../components/ui/Icons.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

function BrandMark() {
  return (
    <svg
      className="brand-mark"
      xmlns="http://www.w3.org/2000/svg"
      width="28"
      height="28"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#1E3A5F" />
      <path
        d="M22.5 7.5a3.5 3.5 0 1 0 3.2 4.9 2.7 2.7 0 0 1-3.2-4.9Z"
        fill="#F5F7FA"
        opacity="0.92"
      />
      <rect x="6" y="13" width="6" height="13" rx="1" fill="#F5F7FA" />
      <rect x="13" y="9" width="7" height="17" rx="1" fill="#F5F7FA" />
      <rect x="21" y="16" width="5" height="10" rx="1" fill="#F5F7FA" opacity="0.82" />
      <rect x="8" y="16" width="2" height="2" fill="#1E3A5F" />
      <rect x="8" y="20" width="2" height="2" fill="#1E3A5F" />
      <rect x="15" y="12" width="3" height="2" fill="#1E3A5F" />
      <rect x="15" y="16" width="3" height="2" fill="#1E3A5F" />
      <rect x="15" y="20" width="3" height="2" fill="#1E3A5F" />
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
          <div className="sidebar-user">
            <span className="sidebar-user-name" title={user.fullName}>
              {user.fullName}
            </span>
            <div>
              <StatusBadge status={user.role} />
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
  );
}
