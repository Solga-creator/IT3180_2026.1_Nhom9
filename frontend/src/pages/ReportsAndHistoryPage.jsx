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

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Báo cáo & Lịch sử</h1>
          <p className="page-subtitle">
            Tổng hợp số thu theo kỳ hóa đơn hoặc tháng thực thu và tra cứu chứng
            từ từng căn hộ.
          </p>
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

      <div className="filter-bar">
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

      {summary.loading ? (
        <p className="muted">Đang tải tổng hợp báo cáo…</p>
      ) : (
        summary.data && (
          <>
            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">Phí bắt buộc</span>
                <span className="kpi-value">
                  {formatVnd(summary.data.totals.mandatoryCollected)}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Quỹ tự nguyện</span>
                <span className="kpi-value">
                  {formatVnd(summary.data.totals.voluntaryCollected)}
                </span>
              </div>
              <div className="kpi-card featured">
                <span className="kpi-label">Tổng thu</span>
                <span className="kpi-value">
                  {formatVnd(summary.data.totals.grandTotal)}
                </span>
              </div>
            </div>

            {summary.data.scope && (
              <p className="hint" style={{ marginBottom: "var(--space-3)" }}>
                {summary.data.scope}
              </p>
            )}

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Khoản thu</th>
                    <th className="num-col">Số tiền hợp lệ</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.data.mandatory.items.map((i) => (
                    <tr key={i.feeCode}>
                      <td>{i.feeName}</td>
                      <td className="num-col">
                        {formatVnd(i.collectedAmount)}
                      </td>
                    </tr>
                  ))}
                  {summary.data.voluntary.items.map((i) => (
                    <tr key={i.campaignId}>
                      <td>
                        {i.campaignName}{" "}
                        <span className="muted">
                          · {formatFundName(i.fundCode)}
                        </span>
                      </td>
                      <td className="num-col">
                        {formatVnd(i.collectedAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      )}

      <div
        className="row-actions"
        style={{ marginTop: "var(--space-8)", marginBottom: "var(--space-2)" }}
      >
        <h2 style={{ margin: 0 }}>Lịch sử theo căn hộ</h2>
        {selectedApartment && (
          <RoomBadge roomNumber={selectedApartment.roomNumber} />
        )}
      </div>

      {!apartmentId ? (
        <div className="empty-state">
          Chọn một căn hộ ở bộ lọc phía trên để xem đầy đủ lịch sử hóa đơn và in
          lại chứng từ.
        </div>
      ) : history.loading ? (
        <p className="muted">Đang tải lịch sử căn hộ…</p>
      ) : (
        <>
          <p className="hint">
            Lịch sử bao gồm mọi kỳ thu và cả chứng từ đã hủy của căn hộ đã chọn.
          </p>

          <h3>Hóa đơn và các phiên bản</h3>
          {!history.data?.bills?.length ? (
            <div className="empty-state" style={{ marginBottom: "var(--space-4)" }}>
              Chưa có hóa đơn nào cho căn hộ này.
            </div>
          ) : (
            <div
              className="table-scroll"
              style={{ marginBottom: "var(--space-6)" }}
            >
              <table>
                <thead>
                  <tr>
                    <th>Kỳ / Phiên bản</th>
                    <th>Chủ hộ lúc phát hành</th>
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
                      <th>Ngày thu</th>
                      <th>Trạng thái</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {history.data.items.map((i) => (
                      <tr key={i.kind + i.id}>
                        <td className="mono">{i.receiptNumber}</td>
                        <td>
                          {i.kind === "MANDATORY"
                            ? "Phí bắt buộc"
                            : "Quỹ tự nguyện"}
                        </td>
                        <td className="num-col">{formatVnd(i.amount)}</td>
                        <td className="mono">{formatDateTime(i.timestamp)}</td>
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
