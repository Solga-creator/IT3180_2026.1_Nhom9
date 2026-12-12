import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../services/api.js";
import {
  currentPeriodCode,
  formatVnd,
  formatDateTime,
  formatFundName,
} from "../utils/format.js";
import { buildQuery } from "../services/billingRequests.mjs";
import BillPanel from "../components/billing/BillPanel.jsx";
import {
  Feedback,
  Pager,
  PrintDialog,
} from "../components/billing/FinancialUI.jsx";
import { Icon } from "../components/ui/Icons.jsx";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

export default function ReportsAndHistoryPage() {
  const [params, setParams] = useSearchParams();
  const mode = params.get("mode") || "period";
  const value =
    params.get(mode === "period" ? "period" : "month") || currentPeriodCode();
  const apartmentId = params.get("apartmentId") || "";
  const search = params.get("search") || "";
  const status = params.get("status") || "";

  const [searchDraft, setSearchDraft] = useState(search);
  const [prevSearch, setPrevSearch] = useState(search);
  if (prevSearch !== search) {
    setPrevSearch(search);
    setSearchDraft(search);
  }
  const debouncedSearch = useDebouncedValue(searchDraft, 250);

  const [page, setPage] = useState(1);
  const [prevApartmentId, setPrevApartmentId] = useState(apartmentId);
  if (prevApartmentId !== apartmentId) {
    setPrevApartmentId(apartmentId);
    if (page !== 1) setPage(1);
  }
  const [documents, setDocuments] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (debouncedSearch !== searchDraft || debouncedSearch === search) return;
    const next = new URLSearchParams(params);
    if (debouncedSearch) next.set("search", debouncedSearch);
    else next.delete("search");
    setParams(next, { replace: true });
  }, [debouncedSearch, searchDraft, search, params, setParams]);

  const query = buildQuery({
    mode,
    [mode === "period" ? "period" : "month"]: value,
    apartmentId,
    search,
    status,
  });

  const summary = useFinancialQuery(
    "/api/reports/collections?" + query,
    refresh,
  );
  const apartments = useFinancialQuery("/api/apartments");
  const history = useFinancialQuery(
    apartmentId ? `/api/apartments/${apartmentId}/payments?page=${page}` : null,
    refresh,
  );

  const selectedApartment = apartments.data?.apartments?.find(
    (a) => String(a.id) === String(apartmentId),
  );

  function change(values) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(values)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (values.mode) {
      const targetKey = values.mode === "period" ? "period" : "month";
      const otherKey = values.mode === "period" ? "month" : "period";
      if (!next.get(targetKey) && value) next.set(targetKey, value);
      next.delete(otherKey);
    }
    setPage(1);
    setParams(next);
  }

  async function download() {
    setBusy(true);
    setError("");
    try {
      const exportQuery = buildQuery({
        mode,
        [mode === "period" ? "period" : "month"]: value,
        apartmentId,
        search: searchDraft.trim(),
        status,
      });
      const blob = await api(
        "/api/reports/collections/export?" + exportQuery,
        {},
        "blob",
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bao-cao-${mode}-${value}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const grandTotal = Number(summary.data?.totals?.grandTotal || 0);
  const mandatoryCol = Number(summary.data?.totals?.mandatoryCollected || 0);
  const voluntaryCol = Number(summary.data?.totals?.voluntaryCollected || 0);
  const mandatoryPct =
    grandTotal > 0 ? Math.round((mandatoryCol / grandTotal) * 100) : 0;
  const voluntaryPct = grandTotal > 0 ? 100 - mandatoryPct : 0;

  return (
    <section>
      <div className="page-header dom-rep">
        <div>
          <div className="page-header-title-row">
            <span className="domain-icon-box dom-rep">
              <Icon name="pieChart" size={20} />
            </span>
            <div>
              <h1 className="page-title">Báo cáo phân tích &amp; Lịch sử căn hộ</h1>
              <p className="page-subtitle">
                Tổng hợp cơ cấu nguồn thu theo kỳ hóa đơn hoặc tháng thực thu, kết
                hợp tra cứu lịch sử chứng từ của từng căn hộ.
              </p>
            </div>
          </div>
        </div>
        <div className="page-actions">
          <button
            type="button"
            disabled={busy || summary.loading}
            onClick={download}
          >
            <Icon name="download" size={16} />
            <span>{busy ? "Đang xuất…" : "Xuất Excel cùng bộ lọc"}</span>
          </button>
        </div>
      </div>

      <Feedback
        error={
          error ||
          summary.error ||
          apartments.error ||
          (apartmentId && history.error)
        }
      />

      <div className="surface-card" style={{ marginBottom: "var(--space-5)" }}>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <label>
            Chế độ
            <select
              value={mode}
              onChange={(e) => change({ mode: e.target.value })}
            >
              <option value="period">Kỳ hóa đơn</option>
              <option value="collection_month">Tháng thực thu (VN)</option>
            </select>
          </label>
          <label>
            {mode === "period" ? "Kỳ hóa đơn" : "Tháng thực thu"}
            <input
              type="month"
              value={value}
              onChange={(e) => {
                if (e.target.value)
                  change({
                    [mode === "period" ? "period" : "month"]: e.target.value,
                  });
              }}
            />
          </label>
          <label>
            Căn hộ
            <select
              value={apartmentId}
              onChange={(e) => change({ apartmentId: e.target.value })}
            >
              <option value="">Tất cả căn</option>
              {apartments.data?.apartments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.roomNumber}
                </option>
              ))}
            </select>
          </label>
          <label style={{ flex: 1, minWidth: 200 }}>
            Từ khóa
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => {
                setSearchDraft(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo số phòng hoặc người nộp…"
              maxLength={120}
            />
          </label>
          <label>
            Trạng thái hóa đơn
            <select
              value={status}
              onChange={(e) => change({ status: e.target.value })}
            >
              <option value="">Tất cả</option>
              <option value="UNPAID">Chưa nộp</option>
              <option value="PARTIAL">Nộp một phần</option>
              <option value="PAID">Đã nộp đủ</option>
            </select>
          </label>
        </div>
      </div>

      {summary.loading ? (
        <p className="muted">Đang tải tổng hợp báo cáo…</p>
      ) : (
        summary.data && (
          <div className="kpi-grid">
            <div className="kpi-card dom-bill">
              <div className="kpi-card-top">
                <span className="kpi-label">Phí bắt buộc ({mandatoryPct}%)</span>
                <span className="domain-icon-box dom-bill" style={{ width: 30, height: 30, borderRadius: 8 }}>
                  <Icon name="invoice" size={15} />
                </span>
              </div>
              <span className="kpi-value">
                {formatVnd(summary.data.totals.mandatoryCollected)}
              </span>
            </div>
            <div className="kpi-card dom-pay">
              <div className="kpi-card-top">
                <span className="kpi-label">Quỹ tự nguyện ({voluntaryPct}%)</span>
                <span className="domain-icon-box dom-pay" style={{ width: 30, height: 30, borderRadius: 8 }}>
                  <Icon name="heart" size={15} />
                </span>
              </div>
              <span className="kpi-value">
                {formatVnd(summary.data.totals.voluntaryCollected)}
              </span>
            </div>
            <div className="kpi-card featured">
              <div className="kpi-card-top">
                <span className="kpi-label">Tổng thu hợp lệ</span>
                <Icon name="trendingUp" size={17} />
              </div>
              <span className="kpi-value">
                {formatVnd(summary.data.totals.grandTotal)}
              </span>
            </div>
          </div>
        )
      )}

      {/* Side-by-Side Layout: Visual Collection Breakdown + Apartment Payment Ledger */}
      <div className="side-by-side-balanced">
        <div className="surface-card dom-rep">
          <div className="row-actions" style={{ gap: "10px", marginBottom: "var(--space-3)" }}>
            <span className="domain-icon-box dom-rep" style={{ width: 34, height: 34 }}>
              <Icon name="chart" size={17} />
            </span>
            <div>
              <h2 style={{ margin: 0 }}>Cơ cấu các khoản thu</h2>
              {summary.data?.scope && <small>{summary.data.scope}</small>}
            </div>
          </div>

          {summary.data && (
            <>
              <div className="analytics-meter-track" style={{ height: 12, marginBottom: "16px", gap: 3 }}>
                <div
                  className="analytics-meter-fill"
                  style={{
                    width: `${Math.max(mandatoryPct, grandTotal > 0 ? 4 : 50)}%`,
                    background: "var(--dom-bill)",
                  }}
                  title={`Phí bắt buộc: ${mandatoryPct}%`}
                />
                <div
                  className="analytics-meter-fill"
                  style={{
                    width: `${Math.max(voluntaryPct, grandTotal > 0 ? 4 : 50)}%`,
                    background: "var(--dom-pay)",
                  }}
                  title={`Quỹ tự nguyện: ${voluntaryPct}%`}
                />
              </div>

              <div style={{ display: "grid", gap: "12px", marginBottom: "var(--space-4)" }}>
                {summary.data.mandatory.items.map((i) => {
                  const pct =
                    grandTotal > 0
                      ? Math.round((Number(i.collectedAmount || 0) / grandTotal) * 100)
                      : 0;
                  return (
                    <div key={i.feeCode}>
                      <div
                        className="row-actions"
                        style={{ justifyContent: "space-between", fontSize: "0.85rem", marginBottom: 4 }}
                      >
                        <span>
                          <strong>{i.feeName}</strong>{" "}
                          <span className="domain-pill dom-bill" style={{ padding: "1px 7px", fontSize: "0.7rem" }}>
                            Bắt buộc
                          </span>
                        </span>
                        <strong className="mono">{formatVnd(i.collectedAmount)}</strong>
                      </div>
                      <div className="analytics-meter-track" style={{ height: 7 }}>
                        <div
                          className="analytics-meter-fill"
                          style={{ width: `${pct}%`, background: "var(--dom-bill)" }}
                        />
                      </div>
                    </div>
                  );
                })}

                {summary.data.voluntary.items.map((i) => {
                  const pct =
                    grandTotal > 0
                      ? Math.round((Number(i.collectedAmount || 0) / grandTotal) * 100)
                      : 0;
                  return (
                    <div key={i.campaignId}>
                      <div
                        className="row-actions"
                        style={{ justifyContent: "space-between", fontSize: "0.85rem", marginBottom: 4 }}
                      >
                        <span>
                          <strong>{i.campaignName}</strong>{" "}
                          <small style={{ display: "inline" }}>
                            ({formatFundName(i.fundCode)})
                          </small>
                        </span>
                        <strong className="mono">{formatVnd(i.collectedAmount)}</strong>
                      </div>
                      <div className="analytics-meter-track" style={{ height: 7 }}>
                        <div
                          className="analytics-meter-fill"
                          style={{ width: `${pct}%`, background: "var(--dom-pay)" }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="surface-card dom-apt">
          <div
            className="row-actions"
            style={{ justifyContent: "space-between", marginBottom: "var(--space-3)" }}
          >
            <div className="row-actions" style={{ gap: "10px" }}>
              <span className="domain-icon-box dom-apt" style={{ width: 34, height: 34 }}>
                <Icon name="building" size={17} />
              </span>
              <div>
                <h2 style={{ margin: 0 }}>Lịch sử chứng từ theo căn hộ</h2>
                <small>Chọn nhanh phòng để đối soát hóa đơn &amp; in lại biên lai</small>
              </div>
            </div>
            {selectedApartment && (
              <RoomBadge roomNumber={selectedApartment.roomNumber} />
            )}
          </div>

          {/* Quick Clickable Room Selector Pills */}
          {apartments.data?.apartments?.length > 0 && (
            <div className="row-actions" style={{ marginBottom: "var(--space-4)", gap: "6px" }}>
              {apartments.data.apartments.map((a) => {
                const active = String(a.id) === String(apartmentId);
                return (
                  <button
                    key={a.id}
                    type="button"
                    className={active ? "" : "link"}
                    style={{ minHeight: 30, padding: "0 10px", fontSize: "0.78rem" }}
                    onClick={() =>
                      change({ apartmentId: active ? "" : String(a.id) })
                    }
                  >
                    P.{a.roomNumber}
                  </button>
                );
              })}
            </div>
          )}

          {!apartmentId ? (
            <div className="empty-state">
              <Icon name="building" size={22} />
              <span>
                Chọn một mã căn hộ ở trên để mở toàn bộ lịch sử hóa đơn và biên lai thu.
              </span>
            </div>
          ) : history.loading ? (
            <p className="muted">Đang tải lịch sử căn hộ…</p>
          ) : (
            <>
              <h3>Hóa đơn và các phiên bản</h3>
              {!history.data?.bills?.length ? (
                <div className="empty-state" style={{ marginBottom: "var(--space-4)" }}>
                  Chưa có hóa đơn nào cho căn hộ này.
                </div>
              ) : (
                <div
                  className="table-scroll"
                  style={{ marginBottom: "var(--space-4)" }}
                >
                  <table>
                    <thead>
                      <tr>
                        <th>Kỳ / Bản</th>
                        <th>Chủ hộ</th>
                        <th className="num-col">Phải thu</th>
                        <th>Trạng thái</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {history.data.bills.map((b) => (
                        <tr key={b.id}>
                          <td className="mono">
                            {b.periodCode} · v{b.revision}
                          </td>
                          <td>{b.payerNameSnapshot}</td>
                          <td className="num-col">{formatVnd(b.totalDue)}</td>
                          <td>
                            <StatusBadge
                              status={
                                b.lifecycleStatus === "CANCELLED"
                                  ? "CANCELLED"
                                  : "ISSUED"
                              }
                              label={
                                b.lifecycleStatus === "CANCELLED"
                                  ? "Đã hủy"
                                  : "Đang hiệu lực"
                              }
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="link"
                              onClick={async () => {
                                try {
                                  setSelectedBill(
                                    (await api(`/api/bills/${b.id}/notice`)).notice
                                      .bill,
                                  );
                                } catch (err) {
                                  setError(err.message);
                                }
                              }}
                            >
                              Mở hóa đơn
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <h3>Các lần thu</h3>
              {!history.data?.items?.length ? (
                <div className="empty-state">Chưa có giao dịch thu cho căn hộ này.</div>
              ) : (
                <>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Biên nhận</th>
                          <th>Loại</th>
                          <th className="num-col">Số tiền</th>
                          <th>Trạng thái</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {history.data.items.map((i) => (
                          <tr key={i.kind + i.id}>
                            <td>
                              <span className="mono">{i.receiptNumber}</span>
                              <small className="mono">{formatDateTime(i.timestamp)}</small>
                            </td>
                            <td>
                              {i.kind === "MANDATORY"
                                ? "Phí bắt buộc"
                                : "Quỹ tự nguyện"}
                            </td>
                            <td className="num-col">{formatVnd(i.amount)}</td>
                            <td>
                              <StatusBadge status={i.status} />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="link"
                                onClick={async () => {
                                  try {
                                    setDocuments([
                                      (
                                        await api(
                                          `/api/${i.kind === "MANDATORY" ? "payments" : "contributions"}/${i.id}/receipt`,
                                        )
                                      ).receipt,
                                    ]);
                                  } catch (err) {
                                    setError(err.message);
                                  }
                                }}
                              >
                                Xem / In lại
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pager pagination={history.data?.pagination} onPage={setPage} />
                </>
              )}
            </>
          )}
        </div>
      </div>

      {selectedBill && (
        <BillPanel
          key={selectedBill.id}
          bill={selectedBill}
          onClose={() => setSelectedBill(null)}
          onChange={() => setRefresh((v) => v + 1)}
          onPrint={setDocuments}
        />
      )}
      {documents && (
        <PrintDialog documents={documents} onClose={() => setDocuments(null)} />
      )}
    </section>
  );
}
