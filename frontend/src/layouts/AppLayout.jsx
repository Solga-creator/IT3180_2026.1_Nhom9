import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { Icon } from "../components/ui/Icons.jsx";
import { ThemeToggle } from "../components/ui/ThemeToggle.jsx";
import { Avatar } from "../components/ui/Visuals.jsx";
import { formatRole } from "../utils/format.js";
import { findActiveNav, getNavGroups, isItemActive } from "./navigation.js";

export function BrandMark({ size = 34 }) {
  return (
    <svg
      className="brand-mark"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 34 34"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bmSky" x1="4" y1="2" x2="30" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <circle cx="17" cy="17" r="16" fill="url(#bmSky)" />
      <path d="M21.5 6.5a9.5 9.5 0 1 0 6 15.2A10.5 10.5 0 0 1 21.5 6.5Z" fill="#ffffff" opacity="0.95" />
      <rect x="11" y="15" width="4" height="11" rx="1" fill="#1E3A8A" opacity="0.85" />
      <rect x="16" y="11" width="4.5" height="15" rx="1" fill="#1E40AF" />
      <rect x="21.5" y="17" width="3.5" height="9" rx="1" fill="#1E3A8A" opacity="0.75" />
      <path d="M17.5 14h1.5M17.5 17h1.5M17.5 20h1.5M12.3 18h1.4M12.3 21h1.4" stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function QuickSearch({ groups, onClose }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);
  const items = groups.flatMap((group) =>
    group.items.map((item) => ({ ...item, group: group.label })),
  );
  const needle = query.trim().toLowerCase();
  const results = needle
    ? items.filter((item) =>
        `${item.label} ${item.desc} ${item.group}`.toLowerCase().includes(needle),
      )
    : items;
  const active = Math.min(cursor, Math.max(0, results.length - 1));

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function go(item) {
    if (!item) return;
    navigate(item.to);
    onClose();
  }

  return (
    <div className="modal-backdrop quick-search-backdrop" onMouseDown={onClose}>
      <div
        className="quick-search"
        role="dialog"
        aria-modal="true"
        aria-label="Tìm nhanh chức năng"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="quick-search-input">
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            value={query}
            placeholder="Tìm chức năng: căn hộ, hoá đơn, nhật ký…"
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") onClose();
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setCursor((c) => Math.min(c + 1, results.length - 1));
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setCursor((c) => Math.max(c - 1, 0));
              }
              if (event.key === "Enter") go(results[active]);
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="quick-search-list">
          {results.map((item, index) => (
            <li key={item.to}>
              <button
                type="button"
                className={index === active ? "active" : undefined}
                onMouseEnter={() => setCursor(index)}
                onClick={() => go(item)}
              >
                <span className={`domain-icon-box ${item.domainClass}`}>
                  <Icon name={item.icon} size={17} />
                </span>
                <span className="quick-search-text">
                  <strong>{item.label}</strong>
                  <small>{item.desc}</small>
                </span>
                <span className="quick-search-group">{item.group}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="muted" style={{ padding: "16px" }}>
              Không tìm thấy chức năng phù hợp.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}`;
  const [openedAtRoute, setOpenedAtRoute] = useState(null);
  const drawerOpen = openedAtRoute === routeKey;
  const [menuAtRoute, setMenuAtRoute] = useState(null);
  const openMenu = menuAtRoute?.route === routeKey ? menuAtRoute.id : null;
  const [searchOpen, setSearchOpen] = useState(false);
  const navRef = useRef(null);

  const navGroups = getNavGroups(user.role);
  const { group: activeGroup } = findActiveNav(navGroups, location.pathname);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpenedAtRoute(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
      if (event.key === "Escape") setMenuAtRoute(null);
    };
    const onPointerDown = (event) => {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setMenuAtRoute(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  const displayName = user.fullName || user.username;

  return (
    <div className="app-shell">
      <div className="topnav-wrap no-print">
        <header className="topnav" aria-label="Thanh điều hướng">
          <div className="topnav-brand">
            <button
              type="button"
              className="secondary icon-only mobile-menu-trigger"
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
                <span className="brand-sub">
                  {user.role === "RESIDENT" ? "Residence" : "Tower · SE09"}
                </span>
              </span>
            </NavLink>
          </div>

          <nav className="topnav-track" aria-label="Danh mục chính" ref={navRef}>
            {navGroups.map((group) => {
              const groupActive = group.id === activeGroup?.id;
              const single = group.items.length === 1;
              const className = `topnav-cat${groupActive ? " active" : ""}`;
              if (single) {
                const item = group.items[0];
                return (
                  <NavLink key={group.id} to={item.to} end={item.end} className={className}>
                    <Icon name={group.icon} size={16} />
                    <span>{group.label}</span>
                  </NavLink>
                );
              }
              const isOpen = openMenu === group.id;
              return (
                <div
                  key={group.id}
                  className={`topnav-group${isOpen ? " open" : ""}`}
                  onMouseEnter={() => setMenuAtRoute({ id: group.id, route: routeKey })}
                  onMouseLeave={() => setMenuAtRoute(null)}
                >
                  <button
                    type="button"
                    className={className}
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setMenuAtRoute(isOpen ? null : { id: group.id, route: routeKey })
                    }
                  >
                    <Icon name={group.icon} size={16} />
                    <span>{group.label}</span>
                    <Icon name="chevronDown" size={13} className="topnav-caret" />
                  </button>
                  <div className="topnav-menu" role="menu">
                    {group.items.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        role="menuitem"
                        className={`topnav-menu-link${isItemActive(item, location.pathname) ? " active" : ""}`}
                        onClick={() => setMenuAtRoute(null)}
                      >
                        <span className={`domain-icon-box ${item.domainClass}`}>
                          <Icon name={item.icon} size={17} />
                        </span>
                        <span className="topnav-menu-text">
                          <strong>{item.label}</strong>
                          <small>{item.desc}</small>
                        </span>
                      </NavLink>
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>

          <div className="topnav-tools">
            <ThemeToggle className="topnav-search" />
            <button
              type="button"
              className="topnav-search"
              onClick={() => setSearchOpen(true)}
              aria-label="Tìm nhanh chức năng (⌘K)"
              title="Tìm nhanh (⌘K)"
            >
              <Icon name="search" size={17} />
            </button>
            <NavLink to="/profile" className="topnav-user" title="Tài khoản & bảo mật">
              <Avatar name={displayName} size={36} />
              <span className="topnav-user-meta">
                <strong>{displayName}</strong>
                <small>{formatRole(user.role)}</small>
              </span>
            </NavLink>
            <button
              type="button"
              className="ghost icon-only"
              onClick={logout}
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <Icon name="logout" size={17} />
            </button>
          </div>
        </header>
      </div>

      {searchOpen && (
        <QuickSearch groups={navGroups} onClose={() => setSearchOpen(false)} />
      )}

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
              <span className="brand-sub">Tower · SE09</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="ghost icon-only"
            aria-label="Đóng menu điều hướng"
            onClick={() => setOpenedAtRoute(null)}
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navGroups.map((group) => (
            <div key={group.id} className="nav-group">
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
          <Avatar name={displayName} size={36} />
          <div className="sidebar-user">
            <strong>{displayName}</strong>
            <small>{formatRole(user.role)}</small>
          </div>
          <button type="button" className="secondary sm" onClick={logout}>
            <Icon name="logout" size={15} />
            <span>Thoát</span>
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
