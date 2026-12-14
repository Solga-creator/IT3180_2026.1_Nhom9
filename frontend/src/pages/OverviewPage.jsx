import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api.js";
import { Icon } from "../components/ui/Icons.jsx";
import { Donut, FundTube, PageHeader } from "../components/ui/Visuals.jsx";
import {
  BuildingElevation,
  UnitLegend,
} from "../components/ui/BuildingVisualizer.jsx";
import {
  buildElevationFloors,
  formatAreaNum,
} from "../utils/buildingHelpers.js";
import { summarizeRooms, unitToneFor } from "../utils/occupancy.js";
import {
  currentPeriodCode,
  formatDateVN,
  formatFundName,
  formatVnd,
  todayIsoDate,
} from "../utils/format.js";

const RESIDENCY_SEGMENTS = [
  { status: "Thường trú", color: "#10b981" },
  { status: "Chuyển đến", color: "#0ea5e9" },
  { status: "Tạm trú", color: "#f59e0b" },
  { status: "Tạm vắng", color: "#f43f5e" },
];

function daysProgress(start, end) {
  const s = new Date(`${start}T00:00:00`).getTime();
  const e = new Date(`${end}T23:59:59`).getTime();
  const now = new Date(`${todayIsoDate()}T12:00:00`).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return { pct: 0, left: 0 };
  const pct = Math.round(Math.min(1, Math.max(0, (now - s) / (e - s))) * 100);
  const left = Math.max(0, Math.ceil((e - now) / 86400000));
  return { pct, left };
}

export default function OverviewPage() {
  const navigate = useNavigate();
  const period = currentPeriodCode();
  const [apartments, setApartments] = useState([]);
  const [residents, setResidents] = useState([]);
  const [billing, setBilling] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api("/api/apartments"),
      api("/api/residents?includeHistory=false").catch(() => ({ residents: [] })),
      api(`/api/billing-periods/${period}/bills?pageSize=1`).catch(() => null),
      api("/api/campaigns?status=OPEN&pageSize=3").catch(() => ({ items: [] })),
    ])
      .then(([aptData, resData, billData, campData]) => {
        if (!active) return;
        setApartments(aptData.apartments || []);
        setResidents(resData.residents || []);
        setBilling(billData);
        setCampaigns(campData?.items || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period]);

  const roomStats = useMemo(() => summarizeRooms(residents), [residents]);
  const floors = useMemo(() => buildElevationFloors(apartments), [apartments]);
  const activeResidents = residents.filter((r) => r.currentStatus !== "Chuyển đi");
  const occupied = apartments.filter((a) => unitToneFor(roomStats, a.roomNumber) !== "vacant").length;
  const occupancyPct = apartments.length ? Math.round((occupied / apartments.length) * 100) : 0;
  const totalArea = apartments.reduce((s, a) => s + (Number(a.area) || 0), 0);
  const households = new Set(activeResidents.map((r) => r.householdId).filter(Boolean)).size;

  const totals = billing?.totals;
  const billCount = billing?.pagination?.totalItems || 0;
  const due = Number(totals?.totalDue || 0);
  const paid = Number(totals?.totalPaid || 0);
  const collectPct = due > 0 ? Math.min(100, Math.round((paid / due) * 100)) : 0;

  const residencyCounts = RESIDENCY_SEGMENTS.map((seg) => ({
    ...seg,
    count: activeResidents.filter((r) => r.currentStatus === seg.status).length,
  }));

  const [y, m] = period.split("-");

  return (
    <section>
      <PageHeader
        title="Tổng quan · BlueMoon Tower"
        subtitle={`Hôm nay ${formatDateVN(todayIsoDate())} · Kỳ thu ${m}/${y}`}
        actions={
          <>
            <Link to="/billing" className="btn secondary">
              <Icon name="invoice" size={15} />
              <span>Bảng thu kỳ {m}/{y}</span>
            </Link>
            <Link to="/residents" className="btn">
              <Icon name="users" size={15} />
              <span>Hộ & nhân khẩu</span>
            </Link>
          </>
        }
      />

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="stat-row">
        <Link to="/apartments" className="stat-card lift dom-apt">
          <span className="domain-icon-box"><Icon name="building" size={18} /></span>
          <div>
            <strong className="mono">{apartments.length}</strong>
            <small>Căn hộ · {formatAreaNum(totalArea)} m²</small>
          </div>
          <Donut value={occupancyPct} size={44} stroke={5} color="var(--sky)">
            <span style={{ fontSize: "0.62rem" }}>{occupancyPct}%</span>
          </Donut>
        </Link>
        <Link to="/residents" className="stat-card lift dom-res">
          <span className="domain-icon-box"><Icon name="users" size={18} /></span>
          <div>
            <strong className="mono">{activeResidents.length}</strong>
            <small>Cư dân · {households} hộ</small>
          </div>
        </Link>
        <Link to="/billing" className="stat-card lift dom-pay">
          <span className="domain-icon-box"><Icon name="checkCircle" size={18} /></span>
          <div>
            <strong className="mono">{billCount ? `${collectPct}%` : "—"}</strong>
            <small>{billCount ? `Đã thu kỳ ${m}/${y}` : `Chưa phát hành kỳ ${m}/${y}`}</small>
          </div>
        </Link>
        <Link to="/billing?unpaidOnly=true" className="stat-card lift dom-fund">
          <span className="domain-icon-box"><Icon name="alert" size={18} /></span>
          <div>
            <strong className="mono">{formatVnd(totals?.currentPeriodDebt || 0)}</strong>
            <small>Còn nợ kỳ này</small>
          </div>
        </Link>
      </div>

      {loading ? (
        <p className="muted">Đang tải tổng quan…</p>
      ) : (
        <div className="split narrow-left">
          <div className="card">
            <div className="card-head">
              <div>
                <h2 className="card-title caps">Mặt cắt toà nhà</h2>
                <p className="card-sub">Chọn một tầng để mở sơ đồ mặt bằng</p>
              </div>
              <span className="chip soft">{floors.length} tầng</span>
            </div>
            {apartments.length ? (
              <>
                <BuildingElevation
                  floors={floors}
                  onSelect={(floor) => navigate(`/apartments?floor=${encodeURIComponent(floor.key)}`)}
                  getUnitTone={(apt) => unitToneFor(roomStats, apt.roomNumber)}
                />
                <div style={{ marginTop: "var(--space-4)" }}>
                  <UnitLegend />
                </div>
              </>
            ) : (
              <div className="empty-state">Chưa khai báo căn hộ nào.</div>
            )}
          </div>

          <div className="stack">
            <div className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">
                    <span className="domain-icon-box dom-bill"><Icon name="invoice" size={17} /></span>
                    Tiến độ thu kỳ {m}/{y}
                  </h2>
                </div>
                <Link to="/billing" className="chip">Mở bảng thu →</Link>
              </div>
              {billCount ? (
                <div className="collect-overview">
                  <Donut value={collectPct} size={120} stroke={14} color="url(#collectGrad)">
                    <span className="collect-pct">{collectPct}%</span>
                  </Donut>
                  <svg width="0" height="0" aria-hidden="true">
                    <defs>
                      <linearGradient id="collectGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#8b5cf6" />
                        <stop offset="100%" stopColor="#10b981" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <dl className="collect-figures">
                    <div><dt>Phải thu</dt><dd className="mono">{formatVnd(due)}</dd></div>
                    <div><dt>Đã thu</dt><dd className="mono positive">{formatVnd(paid)}</dd></div>
                    <div><dt>Còn nợ</dt><dd className="mono danger">{formatVnd(totals.currentPeriodDebt)}</dd></div>
                    <div><dt>Hoá đơn</dt><dd className="mono">{billCount}</dd></div>
                  </dl>
                </div>
              ) : (
                <div className="empty-state">
                  <span>Kỳ {m}/{y} chưa phát hành hoá đơn.</span>
                  <Link to="/billing" className="btn sm">Xem trước kỳ mới</Link>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-head">
                <h2 className="card-title">
                  <span className="domain-icon-box dom-res"><Icon name="users" size={17} /></span>
                  Cơ cấu cư trú
                </h2>
                <span className="chip soft">{activeResidents.length} nhân khẩu</span>
              </div>
              <div className="stacked-bar" role="img" aria-label="Cơ cấu cư trú">
                {residencyCounts
                  .filter((s) => s.count > 0)
                  .map((s) => (
                    <span
                      key={s.status}
                      style={{ flexGrow: s.count, background: s.color }}
                      title={`${s.status}: ${s.count}`}
                    />
                  ))}
              </div>
              <div className="legend-grid">
                {residencyCounts.map((s) => (
                  <Link key={s.status} to={`/residents?status=${encodeURIComponent(s.status)}`} className="legend-item">
                    <i style={{ background: s.color }} />
                    <span>{s.status}</span>
                    <strong className="mono">{s.count}</strong>
                  </Link>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <h2 className="card-title">
                  <span className="domain-icon-box dom-fund"><Icon name="handHeart" size={17} /></span>
                  Đợt vận động đang mở
                </h2>
                <Link to="/fees-campaigns" className="chip">Tất cả →</Link>
              </div>
              {campaigns.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>Không có đợt vận động nào đang mở.</p>
              ) : (
                <div className="stack" style={{ gap: 10 }}>
                  {campaigns.map((c) => {
                    const prog = daysProgress(c.startDate, c.endDate);
                    return (
                      <div key={c.id} className="mini-fund">
                        <FundTube pct={prog.pct} />
                        <div style={{ minWidth: 0 }}>
                          <strong>{c.name}</strong>
                          <small>
                            {formatFundName(c.fundCode)} · Còn {prog.left} ngày
                          </small>
                        </div>
                        <strong className="mono">{formatVnd(c.totalContributed)}</strong>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
