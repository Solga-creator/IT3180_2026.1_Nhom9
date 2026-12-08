import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../services/api.js";
import {
  currentPeriodCode,
  formatVnd,
  formatDateTime,
} from "../utils/format.js";
import { buildQuery } from "../services/billingRequests.mjs";
import BillPanel from "../components/billing/BillPanel.jsx";
import {
  Feedback,
  Pager,
  PrintDialog,
} from "../components/billing/FinancialUI.jsx";
export default function ReportsAndHistoryPage() {
  const [params, setParams] = useSearchParams(),
    mode = params.get("mode") || "period",
    value =
      params.get(mode === "period" ? "period" : "month") || currentPeriodCode(),
    apartmentId = params.get("apartmentId") || "",
    search = params.get("search") || "",
    status = params.get("status") || "";
  const [page, setPage] = useState(1),
    [documents, setDocuments] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null),
    [refresh, setRefresh] = useState(0);
  const query = buildQuery({
      mode,
      [mode === "period" ? "period" : "month"]: value,
      apartmentId,
      search,
      status,
    }),
    summary = useFinancialQuery("/api/reports/collections?" + query, refresh),
    apartments = useFinancialQuery("/api/apartments"),
    history = useFinancialQuery(
      apartmentId
        ? `/api/apartments/${apartmentId}/payments?page=${page}`
        : "/api/contributions?page=1",
      refresh,
    );
  function change(values) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(values)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (values.mode) {
      next.delete(values.mode === "period" ? "month" : "period");
    }
    setPage(1);
    setParams(next);
  }
  async function download() {
    setBusy(true);
    setError("");
    try {
      const blob = await api(
          "/api/reports/collections/export?" + query,
          {},
          "blob",
        ),
        url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = `bao-cao-${mode}-${value}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h1>Báo cáo & Lịch sử</h1>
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
        <label>
          Từ khóa
          <input
            value={search}
            onChange={(e) => change({ search: e.target.value })}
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
            <option value="PARTIAL">Một phần</option>
            <option value="PAID">Đã đủ</option>
          </select>
        </label>
        <button disabled={busy || summary.loading} onClick={download}>
          Xuất Excel cùng bộ lọc
        </button>
      </div>
      {summary.loading ? (
        <p>Đang tải…</p>
      ) : (
        summary.data && (
          <>
            <div className="kpi-grid">
              <div className="kpi-card">
                Phí bắt buộc
                <strong>
                  {formatVnd(summary.data.totals.mandatoryCollected)}
                </strong>
              </div>
              <div className="kpi-card">
                Quỹ tự nguyện
                <strong>
                  {formatVnd(summary.data.totals.voluntaryCollected)}
                </strong>
              </div>
              <div className="kpi-card">
                Tổng thu
                <strong>{formatVnd(summary.data.totals.grandTotal)}</strong>
              </div>
            </div>
            <p className="hint">{summary.data.scope}</p>
            <table>
              <thead>
                <tr>
                  <th>Khoản thu</th>
                  <th>Số tiền hợp lệ</th>
                </tr>
              </thead>
              <tbody>
                {summary.data.mandatory.items.map((i) => (
                  <tr key={i.feeCode}>
                    <td>{i.feeName}</td>
                    <td>{formatVnd(i.collectedAmount)}</td>
                  </tr>
                ))}
                {summary.data.voluntary.items.map((i) => (
                  <tr key={i.campaignId}>
                    <td>
                      {i.campaignName} · {i.fundCode}
                    </td>
                    <td>{formatVnd(i.collectedAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )
      )}
      <h2>Lịch sử theo căn hộ</h2>
      {!apartmentId ? (
        <p>Chọn một căn hộ để xem đầy đủ lịch sử và in lại chứng từ.</p>
      ) : history.loading ? (
        <p>Đang tải…</p>
      ) : (
        <>
          <p className="hint">
            Lịch sử gồm mọi kỳ và cả chứng từ đã hủy của căn đã chọn.
          </p>
          <h3>Hóa đơn và các phiên bản</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Kỳ / Phiên bản</th>
                  <th>Chủ hộ lúc phát hành</th>
                  <th>Phải thu</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.data?.bills.map((b) => (
                  <tr key={b.id}>
                    <td>
                      {b.periodCode} · v{b.revision}
                    </td>
                    <td>{b.payerNameSnapshot}</td>
                    <td>{formatVnd(b.totalDue)}</td>
                    <td>
                      {b.lifecycleStatus === "CANCELLED"
                        ? "ĐÃ HỦY"
                        : "Đang hiệu lực"}
                    </td>
                    <td>
                      <button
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
          <h3>Các lần thu</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Biên nhận</th>
                  <th>Loại</th>
                  <th>Số tiền</th>
                  <th>Ngày thu</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.data?.items.map((i) => (
                  <tr key={i.kind + i.id}>
                    <td>{i.receiptNumber}</td>
                    <td>
                      {i.kind === "MANDATORY"
                        ? "Phí bắt buộc"
                        : "Quỹ tự nguyện"}
                    </td>
                    <td>{formatVnd(i.amount)}</td>
                    <td>{formatDateTime(i.timestamp)}</td>
                    <td>{i.status === "VOIDED" ? "ĐÃ HỦY" : "Hợp lệ"}</td>
                    <td>
                      <button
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
