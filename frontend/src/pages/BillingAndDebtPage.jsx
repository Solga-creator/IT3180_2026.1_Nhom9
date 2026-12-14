import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { currentPeriodCode, formatVnd } from "../utils/format.js";
import { buildQuery, resolveBillingFocus } from "../services/billingRequests.mjs";
import {
  Feedback,
  Pager,
  Modal,
  PrintDialog,
} from "../components/billing/FinancialUI.jsx";
import BillPanel from "../components/billing/BillPanel.jsx";
import { Icon } from "../components/ui/Icons.jsx";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { Donut, PageHeader } from "../components/ui/Visuals.jsx";
import { parseFloorInfo } from "../utils/buildingHelpers.js";

export default function BillingAndDebtPage() {
  const { user } = useAuth();
  const canGenerate = ["ADMIN", "ACCOUNTANT"].includes(user.role);
  const canCollect = ["ADMIN", "TREASURER"].includes(user.role);
  const [params, setParams] = useSearchParams();

  const p = params.get("period") || currentPeriodCode();
  const rawPage = Number(params.get("page") || 1);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const search = params.get("search") || "";
  const status = params.get("status") || "";
  const unpaidOnly = params.get("unpaidOnly") === "true" && !status;

  const [focusId, setFocusId] = useState(null);
  const [searchDraft, setSearchDraft] = useState(search);
  const [prevSearch, setPrevSearch] = useState(search);
  if (prevSearch !== search) {
    setPrevSearch(search);
    setSearchDraft(search);
    if (focusId !== null) setFocusId(null);
  }
  const debouncedSearch = useDebouncedValue(searchDraft, 250);

  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState([]);
  const [prevPeriod, setPrevPeriod] = useState(p);
  if (prevPeriod !== p) {
    setPrevPeriod(p);
    if (selected.length) setSelected([]);
    if (focusId !== null) setFocusId(null);
  }
  const [active, setActive] = useState(null);
  const [preview, setPreview] = useState(null);
  const [documents, setDocuments] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (debouncedSearch !== searchDraft || debouncedSearch === search) return;
    const next = new URLSearchParams(params);
    if (debouncedSearch) next.set("search", debouncedSearch);
    else next.delete("search");
    next.delete("page");
    setParams(next, { replace: true });
  }, [debouncedSearch, searchDraft, search, params, setParams]);

  const query = useFinancialQuery(
    `/api/billing-periods/${p}/bills?${buildQuery({
      page,
      search,
      status,
      unpaidOnly: unpaidOnly ? "true" : "",
    })}`,
    refresh,
  );

  function filters(values) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, String(value));
      else next.delete(key);
    }
    if (!("page" in values)) next.delete("page");
    if (
      "search" in values ||
      "status" in values ||
      "unpaidOnly" in values ||
      "period" in values
    ) {
      setFocusId(null);
    }
    setSelected([]);
    setParams(next);
  }

  async function viewPreview() {
    setBusy(true);
    setError("");
    try {
      setPreview(
        await api("/api/billing-periods/preview", {
          method: "POST",
          body: JSON.stringify({ period: p }),
        }),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setBusy(true);
    setError("");
    try {
      await api("/api/billing-periods/generate", {
        method: "POST",
        body: JSON.stringify({ period: p, previewToken: preview.previewToken }),
      });
      setPreview(null);
      setFocusId(null);
      setMessage(`Đã phát hành kỳ ${p}.`);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.message);
      if (err.status === 409) setPreview(null);
    } finally {
      setBusy(false);
    }
  }

  const blockedCount = preview?.blocked?.length ?? 0;
  const totals = query.data?.totals;

  const [heat, setHeat] = useState({
    key: "",
    items: [],
    apartments: [],
    error: "",
  });
  const hasFilter = Boolean(search || status || unpaidOnly);
  const [listOpen, setListOpen] = useState(hasFilter);
  const [prevHasFilter, setPrevHasFilter] = useState(hasFilter);
  if (prevHasFilter !== hasFilter) {
    setPrevHasFilter(hasFilter);
    if (hasFilter) setListOpen(true);
  }
  const heatKey = `${p}:${refresh}`;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const items = [];
        const [aptData] = await Promise.all([
          api("/api/apartments"),
          (async () => {
            for (let pg = 1; ; pg += 1) {
              const data = await api(
                `/api/billing-periods/${p}/bills?${buildQuery({ page: pg, pageSize: 100 })}`,
              );
              items.push(...data.items);
              if (pg >= (data.pagination?.totalPages || 1)) break;
            }
          })(),
        ]);
        if (!cancelled) {
          setHeat({
            key: heatKey,
            items,
            apartments: aptData.apartments || [],
            error: "",
          });
        }
      } catch (err) {
        if (!cancelled)
          setHeat({
            key: heatKey,
            items: [],
            apartments: [],
            error: err.message,
          });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [p, heatKey]);

  async function printNotices(billIds) {
    setBusy(true);
    setError("");
    try {
      setDocuments(
        (
          await api(
            `/api/billing-periods/${p}/notices?billIds=${billIds.join(",")}`,
          )
        ).notices,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const heatLoading = heat.key !== heatKey;
  const heatBills = heatLoading ? [] : heat.items;
  const apartments = heatLoading ? [] : heat.apartments;
  const billsByRoom = new Map(
    heatBills.map((bill) => [String(bill.roomNumberSnapshot).toUpperCase(), bill]),
  );
  const heatCells = [];
  {
    const rooms = new Set([
      ...apartments.map((apt) => String(apt.roomNumber).toUpperCase()),
      ...heatBills.map((bill) => String(bill.roomNumberSnapshot).toUpperCase()),
    ]);
    for (const room of rooms) {
      const bill = billsByRoom.get(room);
      const apt = apartments.find(
        (a) => String(a.roomNumber).toUpperCase() === room,
      );
      heatCells.push({
        id: bill?.id || `apt:${room}`,
        roomNumber: bill?.roomNumberSnapshot || apt?.roomNumber || room,
        payerName: bill?.payerNameSnapshot || "",
        status: bill?.status || "UNISSUED",
        debtAmount: bill?.debtAmount,
        totalPaid: bill?.totalPaid,
        bill,
      });
    }
  }
  const heatFloors = [];
  {
    const byFloor = new Map();
    for (const cell of heatCells) {
      const info = parseFloorInfo(cell.roomNumber);
      if (!byFloor.has(info.key)) byFloor.set(info.key, { ...info, cells: [] });
      byFloor.get(info.key).cells.push(cell);
    }
    for (const floor of byFloor.values()) {
      floor.cells.sort((x, y) =>
        String(x.roomNumber).localeCompare(String(y.roomNumber), "vi", {
          numeric: true,
        }),
      );
      heatFloors.push(floor);
    }
    heatFloors.sort((x, y) => y.order - x.order);
  }
  const heatCols = Math.max(1, ...heatFloors.map((f) => f.cells.length), 4);
  const statusCounts = { PAID: 0, PARTIAL: 0, UNPAID: 0, UNISSUED: 0 };
  for (const cell of heatCells)
    statusCounts[cell.status] = (statusCounts[cell.status] || 0) + 1;
  const searchNeedle = search.trim().toLowerCase();
  const matchesFilter = (cell) =>
    (unpaidOnly
      ? cell.status === "UNPAID" || cell.status === "PARTIAL"
      : !status ||
        (status === "UNPAID"
          ? cell.status === "UNPAID" || cell.status === "UNISSUED"
          : cell.status === status)) &&
    (!searchNeedle ||
      String(cell.roomNumber).toLowerCase().includes(searchNeedle) ||
      String(cell.payerName || "")
        .toLowerCase()
        .includes(searchNeedle));

  const filteredCells = hasFilter ? heatCells.filter(matchesFilter) : heatCells;
  const { focusBill, focusCell } = resolveBillingFocus({
    focusId,
    heatBills,
    pageItems: query.data?.items || [],
    heatCells,
    filteredCells,
    hasFilter,
  });
  const focusDue = Number(focusBill?.totalDue) || 0;
  const focusServicePct =
    focusDue > 0
      ? Math.round((Number(focusBill.serviceFee) / focusDue) * 100)
      : 0;
  const heatDue = heatBills.reduce(
    (sum, b) => sum + (Number(b.totalDue) || 0),
    0,
  );
  const heatPaid = heatBills.reduce(
    (sum, b) => sum + (Number(b.totalPaid) || 0),
    0,
  );
  const heatDebt = heatBills.reduce(
    (sum, b) => sum + (Number(b.debtAmount) || 0),
    0,
  );
  const heatPct =
    heatDue > 0 ? Math.min(100, Math.round((heatPaid / heatDue) * 100)) : 0;
  const showPriorDebt =
    !search && !status && !unpaidOnly && Number(totals?.priorPeriodsDebt) > 0;
  const [periodYear, periodMonth] = p.split("-");

  return (
    <section>
      <PageHeader
        title="Bảng thu & Biên lai"
        meta={
          <span className="chip soft mono">
            Kỳ {periodMonth}/{periodYear}
          </span>
        }
        actions={
          <>
            <label className="period-picker">
              <Icon name="calendar" size={15} />
              <span className="sr-only">Kỳ thu</span>
              <input
                type="month"
                value={p}
                onChange={(e) => {
                  if (e.target.value) filters({ period: e.target.value });
                }}
              />
            </label>
            <button
              type="button"
              className="secondary"
              onClick={() => setRefresh((v) => v + 1)}
            >
              <Icon name="refresh" size={16} />
              <span>Tải lại</span>
            </button>
            {canGenerate && (
              <button type="button" disabled={busy} onClick={viewPreview}>
                <Icon name="plus" size={16} />
                <span>Phát hành kỳ mới</span>
              </button>
            )}
          </>
        }
      />

      <Feedback error={error || query.error} message={message} />

      <div className="billing-split">
        <div className="card heat-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                Bản đồ thu phí Toà nhà · Kỳ {periodMonth}/{periodYear}
              </h2>
              <div className="heat-legend">
                <span>
                  <i className="tone-paid" />
                  Đã nộp ({statusCounts.PAID})
                </span>
                <span>
                  <i className="tone-part" />
                  Một phần ({statusCounts.PARTIAL})
                </span>
                <span>
                  <i className="tone-debt" />
                  Còn nợ ({statusCounts.UNPAID})
                </span>
                {statusCounts.UNISSUED > 0 && (
                  <span>
                    <i className="tone-none" />
                    Chưa phát hành ({statusCounts.UNISSUED})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="heat-stats">
            <div className="heat-stat lift">
              <Donut value={100} size={52} stroke={7} color="#94a3b8">
                <strong>Σ</strong>
              </Donut>
              <div>
                <small>Phải thu</small>
                <strong className="mono">{formatVnd(heatDue)}</strong>
                <small>{heatCells.length} căn trên bản đồ</small>
              </div>
            </div>
            <div className="heat-stat lift">
              <Donut value={heatPct || 0} size={52} stroke={7} color="#10b981">
                <strong>{heatPct}%</strong>
              </Donut>
              <div>
                <small>Đã thu</small>
                <strong className="mono" style={{ color: "#059669" }}>
                  {formatVnd(heatPaid)}
                </strong>
                <small>{statusCounts.PAID} căn đã nộp đủ</small>
              </div>
            </div>
            <div className="heat-stat lift">
              <Donut
                value={heatDue > 0 ? Math.round((heatDebt / heatDue) * 100) : 0}
                size={52}
                stroke={7}
                color="#ef4444"
              >
                <strong>!</strong>
              </Donut>
              <div>
                <small>Còn nợ</small>
                <strong className="mono" style={{ color: "#dc2626" }}>
                  {formatVnd(heatDebt)}
                </strong>
                {showPriorDebt ? (
                  <small className="mono">
                    Kỳ trước: {formatVnd(totals.priorPeriodsDebt)}
                  </small>
                ) : (
                  <small>{statusCounts.UNPAID + statusCounts.PARTIAL} căn còn nợ</small>
                )}
              </div>
            </div>
          </div>

          {heatLoading ? (
            <p className="muted">Đang tải bản đồ thu phí…</p>
          ) : heat.error ? (
            <p className="error" role="alert">
              {heat.error}
            </p>
          ) : heatFloors.length === 0 ? (
            <div className="empty-state">
              <Icon name="building" size={24} />
              <strong>Chưa có căn hộ để dựng bản đồ</strong>
              <span>Thêm căn hộ trước, rồi phát hành kỳ thu.</span>
              <Link to="/apartments" className="button-link">
                Đi tới Căn hộ
              </Link>
            </div>
          ) : (
            <div className="heatmap" style={{ "--cols": heatCols }}>
              {heatFloors.map((floor) => (
                <div key={floor.key} className="heat-row">
                  <span className="heat-floor">{floor.label}</span>
                  <div className="heat-cells">
                    {floor.cells.map((cell) => {
                      const tone =
                        cell.status === "PAID"
                          ? "paid"
                          : cell.status === "PARTIAL"
                            ? "part"
                            : cell.status === "UNISSUED"
                              ? "none"
                              : "debt";
                      const dim = !matchesFilter(cell);
                      const on =
                        focusCell &&
                        String(focusCell.roomNumber).toUpperCase() ===
                          String(cell.roomNumber).toUpperCase();
                      return (
                        <button
                          key={cell.id}
                          type="button"
                          className={`heat-cell tone-${tone}${on ? " is-on" : ""}${dim ? " is-dim" : ""}`}
                          aria-label={`Căn ${cell.roomNumber}`}
                          onClick={() => setFocusId(cell.id)}
                        >
                          {cell.roomNumber}
                          <span className="heat-tip" role="tooltip">
                            Căn {cell.roomNumber}
                            {cell.payerName ? ` · ${cell.payerName}` : ""}
                            <strong className="mono">
                              {cell.status === "PAID"
                                ? `Đã nộp ${formatVnd(cell.totalPaid)}`
                                : cell.status === "UNISSUED"
                                  ? "Chưa phát hành hoá đơn"
                                  : `Còn nợ ${formatVnd(cell.debtAmount)}`}
                            </strong>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card receipt-card">
          {!focusBill ? (
            <div className="receipt-empty">
              <div className="receipt-paper is-ghost">
                <div className="receipt-head">
                  <div>
                    <h2>Giấy báo &amp; Biên lai thu phí</h2>
                    <small>
                      Ban quản trị BlueMoon · Tháng {periodMonth}/{periodYear}
                    </small>
                    {focusCell && (
                      <span className="chip soft mono">
                        {focusCell.roomNumber}
                      </span>
                    )}
                  </div>
                  <span className="chip soft">Chưa có hoá đơn</span>
                </div>
                <div className="receipt-cut" aria-hidden="true" />
                <p className="muted" style={{ margin: 0 }}>
                  {focusCell
                    ? `Căn ${focusCell.roomNumber} chưa có hoá đơn trong kỳ này. Phát hành kỳ mới để tạo giấy báo.`
                    : "Chọn một căn trên bản đồ thu phí để xem giấy báo."}
                </p>
                {canGenerate && (
                  <button
                    type="button"
                    style={{ marginTop: 16 }}
                    disabled={busy}
                    onClick={viewPreview}
                  >
                    <Icon name="plus" size={16} />
                    <span>Phát hành kỳ mới</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="receipt-paper">
                <div className="receipt-head">
                  <div>
                    <h2>Giấy báo &amp; Biên lai thu phí</h2>
                    <small>
                      Ban quản trị BlueMoon · Tháng {periodMonth}/{periodYear}
                    </small>
                    <span className="chip soft mono">
                      {focusBill.roomNumberSnapshot} · {focusBill.areaSnapshot}{" "}
                      m²
                    </span>
                  </div>
                  <StatusBadge status={focusBill.status} />
                </div>
                <div className="receipt-cut" aria-hidden="true" />
                <div className="receipt-meta">
                  <div>
                    <small>Chủ hộ</small>
                    <strong>{focusBill.payerNameSnapshot}</strong>
                  </div>
                  <div>
                    <small>Phòng</small>
                    <strong className="mono">
                      {focusBill.roomNumberSnapshot}
                    </strong>
                  </div>
                  <div>
                    <small>Kỳ thu</small>
                    <strong className="mono">
                      {periodMonth}/{periodYear}
                    </strong>
                  </div>
                </div>
                <div className="split-bar" aria-hidden="true">
                  <span style={{ width: `${focusServicePct}%` }}>
                    {focusServicePct}%
                  </span>
                  <span style={{ width: `${100 - focusServicePct}%` }}>
                    {100 - focusServicePct}%
                  </span>
                </div>
                <div className="receipt-fees">
                  <div>
                    <Icon name="wrench" size={18} />
                    <span>
                      <small>Phí dịch vụ</small>
                      <strong className="mono">
                        {formatVnd(focusBill.serviceFee)}
                      </strong>
                    </span>
                  </div>
                  <div>
                    <Icon name="shield" size={18} />
                    <span>
                      <small>Phí quản lý</small>
                      <strong className="mono">
                        {formatVnd(focusBill.managementFee)}
                      </strong>
                    </span>
                  </div>
                </div>
                <hr className="divider" />
                <dl className="receipt-lines">
                  <div>
                    <dt>
                      <Icon name="wrench" size={14} />
                      Phí dịch vụ ({focusBill.areaSnapshot} m² ×{" "}
                      {formatVnd(focusBill.serviceUnitPrice)})
                    </dt>
                    <dd className="mono">{formatVnd(focusBill.serviceFee)}</dd>
                  </div>
                  <div>
                    <dt>
                      <Icon name="shield" size={14} />
                      Phí quản lý ({focusBill.areaSnapshot} m² ×{" "}
                      {formatVnd(focusBill.managementUnitPrice)})
                    </dt>
                    <dd className="mono">
                      {formatVnd(focusBill.managementFee)}
                    </dd>
                  </div>
                  <div>
                    <dt>Đã nộp</dt>
                    <dd className="mono" style={{ color: "#059669" }}>
                      {formatVnd(focusBill.totalPaid)}
                    </dd>
                  </div>
                </dl>
                <hr className="divider" />
                <div className="receipt-total">
                  <span>
                    {Number(focusBill.debtAmount) > 0
                      ? "Còn phải thanh toán"
                      : "Tổng cộng (đã nộp đủ)"}
                  </span>
                  <strong className="mono">
                    {formatVnd(
                      Number(focusBill.debtAmount) > 0
                        ? focusBill.debtAmount
                        : focusBill.totalDue,
                    )}
                  </strong>
                </div>
              </div>
              <div className="receipt-actions">
                <button
                  type="button"
                  className="collect"
                  onClick={() => setActive(focusBill)}
                >
                  <Icon
                    name={focusBill.status === "PAID" ? "receipt" : "wallet"}
                    size={16}
                  />
                  <span>
                    {focusBill.status === "PAID" || !canCollect
                      ? "Chi tiết & biên lai"
                      : "Thu phí"}
                  </span>
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => printNotices([focusBill.id])}
                >
                  <Icon name="printer" size={16} />
                  <span>In giấy báo A5</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="card billing-list-card">
        <div className="card-head">
          <button
            type="button"
            className="ghost billing-list-toggle"
            aria-expanded={listOpen}
            onClick={() => setListOpen((open) => !open)}
          >
            <Icon name={listOpen ? "chevronDown" : "list"} size={16} />
            <h2 className="card-title" style={{ margin: 0 }}>
              Danh sách hoá đơn
            </h2>
            <span className="chip soft mono">
              {query.data?.pagination?.totalItems ?? heatBills.length}
            </span>
          </button>
          {listOpen && (
            <div className="filter-bar billing-filters">
              <label className="search-field">
                <Icon name="search" size={16} />
                <span className="sr-only">Tìm phòng / Chủ hộ</span>
                <input
                  type="search"
                  value={searchDraft}
                  onChange={(e) => {
                    setSearchDraft(e.target.value);
                    setSelected([]);
                  }}
                  placeholder="Tìm số phòng hoặc tên chủ hộ…"
                  maxLength={120}
                />
              </label>
              <div className="filter-chips">
                <button
                  type="button"
                  className={`filter-chip tone-danger${unpaidOnly ? " active" : ""}`}
                  onClick={() => filters({ status: "", unpaidOnly: "true" })}
                >
                  Còn nợ
                </button>
                {[
                  { code: "", label: "Tất cả" },
                  { code: "UNPAID", label: "Chưa nộp", tone: "danger" },
                  { code: "PARTIAL", label: "Một phần", tone: "warning" },
                  { code: "PAID", label: "Đã nộp đủ", tone: "positive" },
                ].map((pill) => (
                  <button
                    key={pill.code || "all"}
                    type="button"
                    className={`filter-chip${pill.tone ? ` tone-${pill.tone}` : ""}${!unpaidOnly && status === pill.code ? " active" : ""}`}
                    onClick={() => filters({ status: pill.code, unpaidOnly: "" })}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {!listOpen ? (
          <p className="muted billing-list-hint">
            Mở danh sách để lọc, chọn nhiều giấy báo và in hàng loạt. Bản đồ phía
            trên là cách thao tác chính.
          </p>
        ) : query.loading ? (
          <p className="muted">Đang tải bảng thu…</p>
        ) : !query.data?.items.length ? (
          <div className="empty-state">
            <Icon name="invoice" size={24} />
            <span>Không có hóa đơn phù hợp trong kỳ {p}.</span>
          </div>
        ) : (
          <>
            {selected.length > 0 && (
              <div className="confirm-box row-between">
                <span>
                  Đã chọn <strong className="mono">{selected.length}</strong>{" "}
                  giấy báo để in hàng loạt.
                </span>
                <div className="row-actions">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => printNotices(selected)}
                  >
                    <Icon name="printer" size={16} />
                    <span>In {selected.length} giấy báo đã chọn</span>
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => setSelected([])}
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>
            )}

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>
                      <span className="sr-only">Chọn in</span>
                    </th>
                    <th>Phòng / Chủ hộ</th>
                    <th className="num-col">Phải thu</th>
                    <th className="num-col">Đã nộp</th>
                    <th className="num-col">Còn nợ</th>
                    <th>Trạng thái</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {query.data.items.map((b) => {
                    const billPaidPct =
                      Number(b.totalDue) > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (Number(b.totalPaid) / Number(b.totalDue)) * 100,
                            ),
                          )
                        : 0;
                    return (
                      <tr
                        key={b.id}
                        className={
                          focusBill?.id === b.id ? "is-focused" : undefined
                        }
                      >
                        <td>
                          <input
                            aria-label={`Chọn in căn ${b.roomNumberSnapshot}`}
                            type="checkbox"
                            checked={selected.includes(b.id)}
                            onChange={(e) =>
                              setSelected((old) =>
                                e.target.checked
                                  ? [...old, b.id]
                                  : old.filter((n) => n !== b.id),
                              )
                            }
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="row-pick"
                            onClick={() => setFocusId(b.id)}
                          >
                            <RoomBadge roomNumber={b.roomNumberSnapshot} />
                            <span>
                              <strong>{b.payerNameSnapshot}</strong>
                              <span
                                className="meter thin"
                                style={{ width: 92 }}
                              >
                                <span
                                  style={{
                                    width: `${billPaidPct}%`,
                                    background:
                                      billPaidPct >= 100
                                        ? "#10b981"
                                        : billPaidPct > 0
                                          ? "#f59e0b"
                                          : "#ef4444",
                                  }}
                                />
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="num-col">{formatVnd(b.totalDue)}</td>
                        <td className="num-col">{formatVnd(b.totalPaid)}</td>
                        <td className="num-col">
                          <strong>{formatVnd(b.debtAmount)}</strong>
                        </td>
                        <td>
                          <StatusBadge status={b.status} />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="secondary sm"
                            onClick={() => setActive(b)}
                          >
                            <Icon name="receipt" size={14} />
                            <span>Chi tiết / Thu / In</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pager
              pagination={query.data.pagination}
              onPage={(n) => filters({ page: n })}
            />
          </>
        )}
      </div>

      {preview && (
        <Modal
          title={`Xem trước kỳ ${preview.period}`}
          busy={busy}
          onClose={() => setPreview(null)}
        >
          <Feedback error={error} />

          <div className="kpi-grid" style={{ marginTop: "var(--space-2)" }}>
            <div className="kpi-card">
              <span className="kpi-label">Căn đủ điều kiện</span>
              <span className="kpi-value">{preview.totals.eligibleCount}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Căn bỏ qua</span>
              <span className="kpi-value">{preview.totals.skippedCount}</span>
            </div>
            {blockedCount > 0 && (
              <div className="kpi-card">
                <span className="kpi-label">Căn bị chặn (thiếu Chủ hộ)</span>
                <span className="kpi-value">{blockedCount}</span>
              </div>
            )}
            <div className="kpi-card featured">
              <span className="kpi-label">Tổng dự kiến phát hành</span>
              <span className="kpi-value">
                {formatVnd(preview.totals.totalDue)}
              </span>
            </div>
          </div>

          {blockedCount > 0 && (
            <div className="error" role="alert">
              <p style={{ marginBottom: "var(--space-2)" }}>
                <strong>
                  Không thể phát hành kỳ {preview.period}: có {blockedCount} căn
                  hộ đang có cư dân nhưng thiếu Chủ hộ hợp lệ.
                </strong>
              </p>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: "1.2rem",
                  display: "grid",
                  gap: "var(--space-2)",
                }}
              >
                {preview.blocked.map((b) => {
                  const activeCount =
                    b.activeMemberCount ?? b.activeResidentCount;
                  return (
                    <li key={b.apartmentId}>
                      <div className="row-actions">
                        <RoomBadge roomNumber={b.roomNumber} />
                        <span>
                          {b.reason}
                          {activeCount != null
                            ? ` (${activeCount} nhân khẩu đang cư trú)`
                            : ""}
                        </span>
                        <Link
                          to={`/residents?apartmentId=${b.apartmentId}&room=${encodeURIComponent(b.roomNumber)}`}
                          onClick={() => setPreview(null)}
                        >
                          Cập nhật Chủ hộ
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <p className="hint">
            Bản xem trước có hiệu lực 10 phút. Dữ liệu thay đổi sẽ yêu cầu xem
            trước lại.
          </p>

          <div
            className="table-scroll"
            style={{ marginBottom: "var(--space-4)" }}
          >
            <table>
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th className="num-col">Diện tích</th>
                  <th className="num-col">Đơn giá DV / QL</th>
                  <th className="num-col">Phải thu</th>
                </tr>
              </thead>
              <tbody>
                {preview.eligible.map((b) => (
                  <tr key={b.apartmentId}>
                    <td>
                      <RoomBadge roomNumber={b.roomNumber} />
                    </td>
                    <td className="num-col">{b.area} m²</td>
                    <td className="num-col">
                      {formatVnd(b.serviceUnitPrice)} /{" "}
                      {formatVnd(b.managementUnitPrice)}
                    </td>
                    <td className="num-col">{formatVnd(b.totalDue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview.skipped.length > 0 && (
            <div style={{ marginBottom: "var(--space-4)" }}>
              {preview.skipped.map((b) => (
                <p
                  key={b.apartmentId}
                  className="hint"
                  style={{ marginBottom: "var(--space-1)" }}
                >
                  Bỏ qua căn {b.roomNumber}: {b.reason}
                </p>
              ))}
            </div>
          )}

          <div className="row-actions">
            <button
              type="button"
              disabled={busy || blockedCount > 0 || !preview.eligible.length}
              onClick={generate}
            >
              {busy ? "Đang phát hành…" : "Xác nhận phát hành"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setPreview(null)}
            >
              Đóng
            </button>
          </div>
        </Modal>
      )}

      {active && (
        <BillPanel
          bill={active}
          onClose={() => setActive(null)}
          onChange={() => {
            setSelected([]);
            setRefresh((v) => v + 1);
          }}
          onPrint={setDocuments}
        />
      )}
      {documents && (
        <PrintDialog documents={documents} onClose={() => setDocuments(null)} />
      )}
    </section>
  );
}
