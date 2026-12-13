import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/useAuth.js";
import { findActiveNav, getNavGroups } from "../../layouts/navigation.js";
import { Icon } from "./Icons.jsx";
import { formatRole } from "../../utils/format.js";

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #38bdf8, #6366f1)",
  "linear-gradient(135deg, #34d399, #0d9488)",
  "linear-gradient(135deg, #fbbf24, #f97316)",
  "linear-gradient(135deg, #f472b6, #f43f5e)",
  "linear-gradient(135deg, #a78bfa, #7c3aed)",
  "linear-gradient(135deg, #60a5fa, #2563eb)",
  "linear-gradient(135deg, #2dd4bf, #0ea5e9)",
];

export function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function hashName(name = "") {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function Avatar({ name, size = 40, className = "" }) {
  const bg = AVATAR_GRADIENTS[hashName(name) % AVATAR_GRADIENTS.length];
  return (
    <span
      className={`avatar ${className}`.trim()}
      style={{ "--av": `${size}px`, "--av-bg": bg }}
      aria-hidden="true"
      title={name}
    >
      {getInitials(name)}
    </span>
  );
}

export function AvatarStack({ names = [], max = 3, size = 26 }) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  return (
    <span className="avatar-stack">
      {shown.map((name, i) => (
        <Avatar key={`${name}-${i}`} name={name} size={size} />
      ))}
      {extra > 0 && <span className="more">+{extra}</span>}
    </span>
  );
}

export function Donut({
  value = 0,
  size = 64,
  stroke = 8,
  color = "var(--sky)",
  track = "var(--bg-track)",
  children,
}) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="donut-arc"
        />
      </svg>
      {children != null && <span className="donut-label">{children}</span>}
    </span>
  );
}

export function ArcGauge({ pct = 0, from, to, id, size = 180, stroke = 16, children }) {
  const value = Math.max(0, Math.min(100, Number(pct) || 0));
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const sweep = 270;
  const c = 2 * Math.PI * r;
  const arcLen = (sweep / 360) * c;
  return (
    <span className="arc-gauge" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="var(--bg-track)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${arcLen} ${c}`}
          transform={`rotate(135 ${cx} ${cy})`}
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * arcLen} ${c}`}
          transform={`rotate(135 ${cx} ${cy})`}
          className="donut-arc"
        />
      </svg>
      <span className="arc-gauge-label">{children}</span>
    </span>
  );
}

const STAFF_ROLE_KEYCARD = {
  ADMIN: { className: "role-admin", dom: "dom-sec", icon: "crown" },
  ACCOUNTANT: { className: "role-accountant", dom: "dom-pay", icon: "calculator" },
  TREASURER: { className: "role-treasurer", dom: "dom-rep", icon: "wallet" },
  BQT: { className: "role-bqt", dom: "dom-apt", icon: "shield" },
};

export function StaffKeycard({
  account,
  selected = false,
  onSelect,
  footer,
  idLabel,
}) {
  const meta = STAFF_ROLE_KEYCARD[account.role] || STAFF_ROLE_KEYCARD.BQT;
  return (
    <article
      className={`staff-keycard ${meta.className}${selected ? " is-selected" : ""} lift`}
    >
      <button type="button" className="staff-keycard-hit" onClick={() => onSelect?.(account)}>
        <div className="staff-keycard-top">
          <span className="keycard-chip" aria-hidden="true" />
          <span className="staff-keycard-nfc">
            <Icon name="nfc" size={18} />
          </span>
        </div>
        <div className="staff-keycard-role">
          <span className={`domain-icon-box ${meta.dom}`}>
            <Icon name={meta.icon} size={16} />
          </span>
          <small>{formatRole(account.role)}</small>
        </div>
        <h3>{account.fullName}</h3>
        <p className="mono staff-keycard-user">@{account.username}</p>
        {idLabel && <span className="staff-keycard-id mono">{idLabel}</span>}
        <div className="staff-keycard-foot">
          <Avatar name={account.fullName} size={36} />
          <StatusBadgeInline />
        </div>
      </button>
      {footer}
    </article>
  );
}

function StatusBadgeInline() {
  return (
    <span className="status-badge tone-positive">
      <span className="status-dot" />
      Đang hoạt động
    </span>
  );
}

export function FundTube({ pct = 0, done = false, tone = "rose" }) {
  const value = Math.max(0, Math.min(100, Number(pct) || 0));
  return (
    <span className={`fund-tube tone-${tone}${done ? " is-done" : ""}`} aria-hidden="true">
      <span className="fund-tube-fill" style={{ height: `${done ? 100 : value}%` }} />
      {done && (
        <svg className="fund-tube-check" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      )}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions, meta }) {
  const { user } = useAuth();
  const location = useLocation();
  const { group, item } = findActiveNav(getNavGroups(user?.role), location.pathname);

  return (
    <header className="page-head">
      <div style={{ minWidth: 0 }}>
        {group && group.items.length > 1 && (
          <nav className="crumbs" aria-label="Breadcrumb">
            <NavLink to={group.items[0].to}>{group.label}</NavLink>
            <span className="sep">/</span>
            <span>{item?.label}</span>
          </nav>
        )}
        <div className="page-title-row">
          <h1 className="page-title">{title}</h1>
          {meta}
        </div>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}
