import { useEffect, useState } from "react";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import {
  currentPeriodCode,
  formatBillStatus,
  formatDateTime,
  formatVnd,
} from "../utils/format.js";

function statusBadgeClass(status) {
  if (status === "PAID") return "badge-paid";
  if (status === "PARTIAL") return "badge-partial";
  return "badge-unpaid";
}

export default function BillingAndDebtPage() {
  const { user } = useAuth();
  const canGenerate = user.role === "ADMIN" || user.role === "ACCOUNTANT";

  const [periodCode, setPeriodCode] = useState(currentPeriodCode());
  const [periods, setPeriods] = useState([]);
  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState({
    totalBills: 0,
    paidCount: 0,
    partialCount: 0,
    unpaidCount: 0,
    totalDue: 0,
    totalPaid: 0,
    totalDebt: 0,
  });
  const [onlyUnpaid, setOnlyUnpaid] = useState(false);
  const [noticeData, setNoticeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function fetchBills(targetPeriod, unpaidOnly) {
    setLoading(true);
    try {
      const endpoint = unpaidOnly
        ? `/api/bills/unpaid?period=${encodeURIComponent(targetPeriod)}`
        : `/api/billing-periods/${encodeURIComponent(targetPeriod)}/bills`;
      const [periodsRes, billsRes] = await Promise.all([
        api("/api/billing-periods"),
        api(endpoint),
      ]);
      setPeriods(periodsRes.periods || []);
      setBills(billsRes.bills || []);
      setSummary(
        billsRes.summary || {
          totalBills: 0,
          paidCount: 0,
          partialCount: 0,
          unpaidCount: 0,
          totalDue: 0,
          totalPaid: 0,
          totalDebt: 0,
        },
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    const targetPeriod = currentPeriodCode();
    Promise.all([
      api("/api/billing-periods"),
      api(`/api/billing-periods/${encodeURIComponent(targetPeriod)}/bills`),
    ])
      .then(([periodsRes, billsRes]) => {
        if (!active) return;
        setPeriods(periodsRes.periods || []);
        setBills(billsRes.bills || []);
        if (billsRes.summary) setSummary(billsRes.summary);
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
  }, []);

  async function onGenerate(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await api("/api/billing-periods/generate", {
        method: "POST",
        body: JSON.stringify({ periodCode }),
      });
      setMessage(
        `Đã sinh bảng thu kỳ ${data.periodCode} cho ${data.summary?.totalBills || 0} căn hộ.`,
      );
      setOnlyUnpaid(false);
      await fetchBills(periodCode, false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onViewNotice(billId) {
    setError("");
    try {
      const data = await api(`/api/bills/${billId}/notice`);
      setNoticeData(data);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="no-print">
        <h1>Bảng thu đầu tháng & Công nợ</h1>
        <p className="hint">
          Sinh bảng thu hàng tháng từ diện tích từng căn hộ × đơn giá hiện hành (US-008), theo dõi căn hộ chưa nộp đủ (US-012) và in Giấy báo phí (US-009).
        </p>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="ok" role="status">
            {message}
          </p>
        )}

        <form className="card form" onSubmit={onGenerate}>
          <h2>Chọn kỳ thu & Sinh bảng thu</h2>
          <div className="filter-bar">
            <label>
              Kỳ thu (YYYY-MM)
              <input
                type="month"
                value={periodCode}
                onChange={(e) => {
                  const next = e.target.value;
                  setPeriodCode(next);
                  if (/^\d{4}-\d{2}$/.test(next)) {
                    setError("");
                    fetchBills(next, onlyUnpaid);
                  }
                }}
                required
              />
            </label>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setError("");
                fetchBills(periodCode, onlyUnpaid);
              }}
            >
              Xem kỳ này
            </button>
            {canGenerate && (
              <button type="submit" disabled={busy}>
                {busy ? "Đang sinh…" : "Sinh bảng thu đầu tháng"}
              </button>
            )}
          </div>
          {periods.length > 0 && (
            <p className="hint">
              Các kỳ đã sinh:{" "}
              {periods.map((p) => p.periodCode).join(", ")}
            </p>
          )}
        </form>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Tổng phải thu ({summary.totalBills} căn)</div>
            <div className="kpi-value">{formatVnd(summary.totalDue)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Tổng đã thu</div>
            <div className="kpi-value">{formatVnd(summary.totalPaid)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">
              Còn nợ ({summary.unpaidCount + summary.partialCount} căn chưa đủ)
            </div>
            <div className="kpi-value">{formatVnd(summary.totalDebt)}</div>
          </div>
        </div>

        <div className="filter-bar">
          <button
            type="button"
            className={onlyUnpaid ? "secondary" : ""}
            onClick={() => {
              setOnlyUnpaid(false);
              setError("");
              fetchBills(periodCode, false);
            }}
          >
            Tất cả căn hộ trong kỳ
          </button>
          <button
            type="button"
            className={onlyUnpaid ? "" : "secondary"}
            onClick={() => {
              setOnlyUnpaid(true);
              setError("");
              fetchBills(periodCode, true);
            }}
          >
            Chỉ xem căn chưa nộp đủ (US-012)
          </button>
        </div>

        {loading ? (
          <p className="muted">Đang tải bảng thu…</p>
        ) : bills.length === 0 ? (
          <p className="muted">
            {onlyUnpaid
              ? `Không có căn hộ nào còn nợ trong kỳ ${periodCode}.`
              : `Chưa có bảng thu cho kỳ ${periodCode}.`}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th>Chủ hộ</th>
                  <th>Diện tích</th>
                  <th>Chi tiết khoản phí</th>
                  <th>Phải thu</th>
                  <th>Đã nộp</th>
                  <th>Còn thiếu</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => (
                  <tr key={bill.id}>
                    <td><strong>{bill.roomNumber}</strong></td>
                    <td>{bill.headResidentName || "Chưa khai báo"}</td>
                    <td>{bill.areaSnapshot} m²</td>
                    <td>
                      {bill.items?.map((item) => (
                        <div key={item.id} className="hint">
                          {item.feeName}: {formatVnd(item.amount)}
                        </div>
                      ))}
                    </td>
                    <td>{formatVnd(bill.totalDue)}</td>
                    <td>{formatVnd(bill.totalPaid)}</td>
                    <td><strong>{formatVnd(bill.debtAmount)}</strong></td>
                    <td>
                      <span className={`badge ${statusBadgeClass(bill.status)}`}>
                        {formatBillStatus(bill.status)}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="link"
                        onClick={() => onViewNotice(bill.id)}
                      >
                        Giấy báo phí
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {noticeData && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Giấy báo phí chung cư"
        >
          <div className="modal-panel">
            <div className="printable-doc">
              <div className="doc-header">
                <h2>GIẤY BÁO PHÍ CHUNG CƯ BLUEMOON</h2>
                <div className="muted">
                  Số chứng từ: <strong>{noticeData.notice?.receiptNumber}</strong> · Kỳ thu:{" "}
                  <strong>{noticeData.bill.periodCode}</strong>
                </div>
              </div>

              <div className="doc-meta">
                <div>
                  Căn hộ: <strong>{noticeData.bill.roomNumber}</strong>
                </div>
                <div>
                  Chủ hộ:{" "}
                  <strong>{noticeData.bill.headResidentName || "Chưa khai báo"}</strong>
                </div>
                <div>
                  Diện tích tính phí: <strong>{noticeData.bill.areaSnapshot} m²</strong>
                </div>
                <div>
                  Ngày lập: <strong>{formatDateTime(noticeData.notice?.issuedAt)}</strong>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Khoản phí</th>
                    <th>Đơn giá</th>
                    <th>Diện tích</th>
                    <th>Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {noticeData.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.feeName}</td>
                      <td>{formatVnd(item.unitPrice)}/m²</td>
                      <td>{item.areaSnapshot} m²</td>
                      <td><strong>{formatVnd(item.amount)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ marginTop: "1rem", textAlign: "right" }}>
                <div>Tổng phải nộp: <strong>{formatVnd(noticeData.bill.totalDue)}</strong></div>
                <div>Đã thanh toán: {formatVnd(noticeData.bill.totalPaid)}</div>
                <div>
                  Số tiền còn phải nộp:{" "}
                  <strong>{formatVnd(noticeData.bill.debtAmount)}</strong>
                </div>
              </div>
            </div>

            <div className="row-actions no-print" style={{ marginTop: "1rem", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => window.print()}>
                In giấy báo (A5/A4)
              </button>
              <button
                type="button"
                className="link"
                onClick={() => setNoticeData(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
