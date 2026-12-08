import { useEffect, useState } from "react";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { formatDateTime, formatVnd, todayIsoDate } from "../utils/format.js";

export default function FeeRatesAndCampaignsPage() {
  const { user } = useAuth();
  const canEditRates = user.role === "ADMIN" || user.role === "ACCOUNTANT";

  const [currentRates, setCurrentRates] = useState({
    SERVICE_FEE: null,
    MANAGEMENT_FEE: null,
  });
  const [rateHistory, setRateHistory] = useState([]);
  const [serviceFee, setServiceFee] = useState("6000");
  const [managementFee, setManagementFee] = useState("7000");
  const [effectiveFrom, setEffectiveFrom] = useState(todayIsoDate());

  const [campaigns, setCampaigns] = useState([]);
  const [campaignName, setCampaignName] = useState("");
  const [fundCode, setFundCode] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState(todayIsoDate());
  const [endDate, setEndDate] = useState(todayIsoDate());

  const [loading, setLoading] = useState(true);
  const [busyRate, setBusyRate] = useState(false);
  const [busyCampaign, setBusyCampaign] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadAll() {
    const [ratesData, campaignsData] = await Promise.all([
      api("/api/fees/rates"),
      api("/api/campaigns"),
    ]);
    setCurrentRates(
      ratesData.current || { SERVICE_FEE: null, MANAGEMENT_FEE: null },
    );
    setRateHistory(ratesData.history || []);
    if (ratesData.current?.SERVICE_FEE) {
      setServiceFee(String(ratesData.current.SERVICE_FEE.unitPrice));
    }
    if (ratesData.current?.MANAGEMENT_FEE) {
      setManagementFee(String(ratesData.current.MANAGEMENT_FEE.unitPrice));
    }
    setCampaigns(campaignsData.campaigns || []);
  }

  useEffect(() => {
    let active = true;
    Promise.all([api("/api/fees/rates"), api("/api/campaigns")])
      .then(([ratesData, campaignsData]) => {
        if (!active) return;
        setCurrentRates(
          ratesData.current || { SERVICE_FEE: null, MANAGEMENT_FEE: null },
        );
        setRateHistory(ratesData.history || []);
        if (ratesData.current?.SERVICE_FEE) {
          setServiceFee(String(ratesData.current.SERVICE_FEE.unitPrice));
        }
        if (ratesData.current?.MANAGEMENT_FEE) {
          setManagementFee(String(ratesData.current.MANAGEMENT_FEE.unitPrice));
        }
        setCampaigns(campaignsData.campaigns || []);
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

  async function onSaveRates(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusyRate(true);
    try {
      await api("/api/fees/rates", {
        method: "PUT",
        body: JSON.stringify({
          serviceFee: Number(serviceFee),
          managementFee: Number(managementFee),
          effectiveFrom,
        }),
      });
      await loadAll();
      setMessage("Đã chốt đơn giá phí dịch vụ và phí quản lý mới.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyRate(false);
    }
  }

  async function onCreateCampaign(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusyCampaign(true);
    try {
      const data = await api("/api/campaigns", {
        method: "POST",
        body: JSON.stringify({
          name: campaignName,
          fundCode,
          description,
          startDate,
          endDate,
        }),
      });
      setMessage(
        `Đã tạo đợt đóng góp "${data.campaign.name}" (${data.campaign.fundCode}).`,
      );
      setCampaignName("");
      setFundCode("");
      setDescription("");
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyCampaign(false);
    }
  }

  async function onToggleCampaign(campaign) {
    setError("");
    setMessage("");
    const nextStatus = campaign.status === "OPEN" ? "CLOSED" : "OPEN";
    try {
      await api(`/api/campaigns/${campaign.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setMessage(
        `Đã ${nextStatus === "CLOSED" ? "đóng" : "mở lại"} đợt "${campaign.name}".`,
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <h1>Đơn giá phí & Quỹ tự nguyện</h1>
      <p className="hint">
        Quản lý đơn giá phí bắt buộc theo m² (US-006) và các đợt đóng góp tự nguyện tách biệt hoàn toàn khỏi công nợ bắt buộc (US-007).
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

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Phí dịch vụ hiện hành (2.500 – 16.500 đ/m²)</div>
          <div className="kpi-value">
            {currentRates.SERVICE_FEE
              ? `${formatVnd(currentRates.SERVICE_FEE.unitPrice)} / m²`
              : "Chưa chốt"}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Phí quản lý hiện hành (≥ 7.000 đ/m²)</div>
          <div className="kpi-value">
            {currentRates.MANAGEMENT_FEE
              ? `${formatVnd(currentRates.MANAGEMENT_FEE.unitPrice)} / m²`
              : "Chưa chốt"}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Số đợt đóng góp tự nguyện</div>
          <div className="kpi-value">{campaigns.length} đợt</div>
        </div>
      </div>

      <div className="two-col">
        <form className="card form" onSubmit={onSaveRates}>
          <h2>Chốt đơn giá phí bắt buộc (US-006)</h2>
          {!canEditRates && (
            <p className="hint">
              Chỉ Quản trị viên hoặc Kế toán BQT được phép thay đổi đơn giá.
            </p>
          )}
          <label>
            Phí dịch vụ chung cư (đ/m², 2.500 – 16.500)
            <input
              type="number"
              step="1"
              min="2500"
              max="16500"
              value={serviceFee}
              onChange={(e) => setServiceFee(e.target.value)}
              disabled={!canEditRates || busyRate}
              required
            />
          </label>
          <label>
            Phí quản lý chung cư (đ/m², ≥ 7.000)
            <input
              type="number"
              step="1"
              min="7000"
              value={managementFee}
              onChange={(e) => setManagementFee(e.target.value)}
              disabled={!canEditRates || busyRate}
              required
            />
          </label>
          <label>
            Ngày áp dụng
            <input
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              disabled={!canEditRates || busyRate}
              required
            />
          </label>
          <button type="submit" disabled={!canEditRates || busyRate}>
            {busyRate ? "Đang lưu…" : "Chốt đơn giá"}
          </button>
        </form>

        <form className="card form" onSubmit={onCreateCampaign}>
          <h2>Tạo đợt đóng góp tự nguyện (US-007)</h2>
          <label>
            Tên đợt / quỹ đóng góp
            <input
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              placeholder="Ví dụ: Quỹ khuyến học 2026"
              minLength={2}
              maxLength={150}
              required
            />
          </label>
          <label>
            Mã quỹ (không dấu cách)
            <input
              value={fundCode}
              onChange={(e) => setFundCode(e.target.value)}
              placeholder="Ví dụ: KHUYEN_HOC_2026"
              minLength={2}
              maxLength={50}
              required
            />
          </label>
          <label>
            Từ ngày
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </label>
          <label>
            Đến ngày
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
              required
            />
          </label>
          <label>
            Mô tả
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mục đích vận động, đối tượng..."
            />
          </label>
          <button type="submit" disabled={busyCampaign}>
            {busyCampaign ? "Đang tạo…" : "Tạo đợt đóng góp"}
          </button>
        </form>
      </div>

      <h2>Danh sách đợt đóng góp tự nguyện</h2>
      {loading ? (
        <p className="muted">Đang tải dữ liệu…</p>
      ) : campaigns.length === 0 ? (
        <p className="muted">Chưa có đợt đóng góp tự nguyện nào.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Mã quỹ</th>
                <th>Tên đợt đóng góp</th>
                <th>Thời gian</th>
                <th>Trạng thái</th>
                <th>Số lượt</th>
                <th>Tổng đã ủng hộ</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.fundCode}</strong></td>
                  <td>
                    {c.name}
                    {c.description && <div className="hint">{c.description}</div>}
                  </td>
                  <td>{c.startDate} – {c.endDate}</td>
                  <td>
                    <span className={`badge ${c.status === "OPEN" ? "badge-open" : "badge-closed"}`}>
                      {c.status === "OPEN" ? "Đang mở" : "Đã đóng"}
                    </span>
                  </td>
                  <td>{c.contributionCount}</td>
                  <td><strong>{formatVnd(c.totalCollected)}</strong></td>
                  <td>
                    <button
                      type="button"
                      className="link"
                      onClick={() => onToggleCampaign(c)}
                    >
                      {c.status === "OPEN" ? "Đóng đợt" : "Mở lại"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>Lịch sử thay đổi đơn giá</h2>
      {rateHistory.length === 0 ? (
        <p className="muted">Chưa có cấu hình đơn giá nào được lưu.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Loại phí</th>
                <th>Đơn giá</th>
                <th>Áp dụng từ</th>
                <th>Người chốt</th>
                <th>Thời điểm lưu</th>
              </tr>
            </thead>
            <tbody>
              {rateHistory.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td><strong>{formatVnd(r.unitPrice)}/m²</strong></td>
                  <td>{r.effectiveFrom}</td>
                  <td>{r.updatedByName || "—"}</td>
                  <td className="muted">{formatDateTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
