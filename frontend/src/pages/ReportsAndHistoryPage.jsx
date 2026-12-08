import { useEffect, useState } from "react";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import {
  formatDateTime,
  formatPaymentMethod,
  formatVnd,
} from "../utils/format.js";

export default function ReportsAndHistoryPage() {
  const { user } = useAuth();
  const canExport = user.role === "ADMIN" || user.role === "ACCOUNTANT";

  const [periodCode, setPeriodCode] = useState("");
  const [summary, setSummary] = useState(null);
  const [apartments, setApartments] = useState([]);
  const [selectedApartmentId, setSelectedApartmentId] = useState("");
  const [aptHistory, setAptHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadSummary(targetPeriod) {
    const query = targetPeriod ? `?period=${encodeURIComponent(targetPeriod)}` : "";
    const data = await api(`/api/reports/collections${query}`);
    setSummary(data);
  }

  async function loadApartmentHistory(aptId) {
    if (!aptId) {
      setAptHistory(null);
      return;
    }
    const data = await api(`/api/apartments/${aptId}/payments`);
    setAptHistory(data);
  }

  useEffect(() => {
    let active = true;
    Promise.all([api("/api/reports/collections"), api("/api/apartments")])
      .then(async ([reportData, aptData]) => {
        if (!active) return;
        setSummary(reportData);
        const list = aptData.apartments || [];
        setApartments(list);
        if (list[0]) {
          setSelectedApartmentId(String(list[0].id));
          const historyData = await api(`/api/apartments/${list[0].id}/payments`);
          if (active) setAptHistory(historyData);
        }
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

  async function onExportExcel() {
    setError("");
    setMessage("");
    setExporting(true);
    try {
      const query = periodCode ? `?period=${encodeURIComponent(periodCode)}` : "";
      const blob = await api(`/api/reports/collections/export${query}`, {}, "blob");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = periodCode
        ? `bao-cao-thu-phi-${periodCode}.xlsx`
        : "bao-cao-thu-phi-tat-ca.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Đã xuất file Excel báo cáo tổng thu theo loại phí và quỹ.");
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <section>
      <h1>Báo cáo thu phí & Lịch sử căn hộ</h1>
      <p className="hint">
        Tổng hợp số đã thu theo từng loại phí bắt buộc và từng quỹ tự nguyện, xuất file Excel (US-014) và tra cứu lịch sử đóng tiền của từng căn hộ (US-013).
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

      <div className="filter-bar">
        <label>
          Lọc theo kỳ (bỏ trống để xem tất cả)
          <input
            type="month"
            value={periodCode}
            onChange={(e) => {
              const next = e.target.value;
              setPeriodCode(next);
              setError("");
              if (!next || /^\d{4}-\d{2}$/.test(next)) {
                loadSummary(next).catch((err) => setError(err.message));
              }
            }}
          />
        </label>
        {periodCode && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setPeriodCode("");
              setError("");
              loadSummary("").catch((err) => setError(err.message));
            }}
          >
            Xem tất cả các kỳ
          </button>
        )}
        {canExport && (
          <button type="button" onClick={onExportExcel} disabled={exporting || loading}>
            {exporting ? "Đang xuất…" : "Xuất báo cáo Excel (.xlsx)"}
          </button>
        )}
      </div>

      {summary && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Tổng đã thu phí bắt buộc</div>
              <div className="kpi-value">
                {formatVnd(summary.totals?.mandatoryCollected)}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Tổng ủng hộ quỹ tự nguyện</div>
              <div className="kpi-value">
                {formatVnd(summary.totals?.voluntaryCollected)}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Tổng cộng toàn bộ</div>
              <div className="kpi-value">{formatVnd(summary.totals?.grandTotal)}</div>
            </div>
          </div>

          <div className="two-col">
            <div>
              <h2>Tổng thu theo loại phí bắt buộc (US-014)</h2>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mã phí</th>
                      <th>Tên loại phí</th>
                      <th>Hóa đơn có thu</th>
                      <th>Tổng đã thu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(summary.mandatory?.items || []).map((item) => (
                      <tr key={item.feeTypeId}>
                        <td>{item.feeCode}</td>
                        <td>{item.feeName}</td>
                        <td>{item.billCount}</td>
                        <td><strong>{formatVnd(item.collectedAmount)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h2>Tổng thu theo quỹ tự nguyện (US-014)</h2>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mã quỹ</th>
                      <th>Tên đợt / quỹ</th>
                      <th>Số lượt</th>
                      <th>Tổng ủng hộ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(summary.voluntary?.items || []).map((item) => (
                      <tr key={item.campaignId}>
                        <td>{item.fundCode}</td>
                        <td>{item.campaignName}</td>
                        <td>{item.contributionCount}</td>
                        <td><strong>{formatVnd(item.collectedAmount)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      <h2 style={{ marginTop: "1.5rem" }}>Lịch sử đóng tiền theo căn hộ (US-013)</h2>
      <div className="filter-bar">
        <label>
          Chọn căn hộ
          <select
            value={selectedApartmentId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedApartmentId(id);
              setError("");
              loadApartmentHistory(id).catch((err) => setError(err.message));
            }}
          >
            {apartments.length === 0 ? (
              <option value="">Chưa có căn hộ</option>
            ) : (
              apartments.map((a) => (
                <option key={a.id} value={a.id}>
                  Phòng {a.roomNumber} ({a.area} m²)
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      {aptHistory && (
        <>
          <p className="hint">
            Căn <strong>{aptHistory.apartment.roomNumber}</strong>: Phí bắt buộc{" "}
            <strong>{formatVnd(aptHistory.summary.totalMandatory)}</strong> · Ủng hộ tự nguyện{" "}
            <strong>{formatVnd(aptHistory.summary.totalVoluntary)}</strong> · Tổng{" "}
            <strong>{formatVnd(aptHistory.summary.grandTotal)}</strong>
          </p>
          {aptHistory.history.length === 0 ? (
            <p className="muted">Căn hộ này chưa có giao dịch đóng tiền nào.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Loại</th>
                    <th>Nội dung</th>
                    <th>Số tiền</th>
                    <th>Hình thức</th>
                    <th>Người nộp</th>
                    <th>Người thu</th>
                    <th>Chứng từ</th>
                    <th>Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {aptHistory.history.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span
                          className={`badge ${
                            item.kind === "MANDATORY" ? "badge-info" : "badge-open"
                          }`}
                        >
                          {item.kind === "MANDATORY" ? "Bắt buộc" : "Tự nguyện"}
                        </span>
                      </td>
                      <td>{item.title}</td>
                      <td><strong>{formatVnd(item.amount)}</strong></td>
                      <td>{formatPaymentMethod(item.paymentMethod)}</td>
                      <td>{item.payerName}</td>
                      <td>{item.recordedByName || "—"}</td>
                      <td>{item.receiptNumber || "—"}</td>
                      <td className="muted">{formatDateTime(item.timestamp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
