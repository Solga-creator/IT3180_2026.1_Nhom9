import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useState } from "react";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { formatVnd, todayIsoDate } from "../utils/format.js";
import { Feedback, Pager, Modal } from "../components/billing/FinancialUI.jsx";
export default function FeeRatesAndCampaignsPage() {
  const { user } = useAuth(),
    canPrice = ["ADMIN", "ACCOUNTANT"].includes(user.role),
    canCampaign = ["ADMIN", "BQT", "ACCOUNTANT"].includes(user.role);
  const [refresh, setRefresh] = useState(0),
    [ratePage, setRatePage] = useState(1),
    [campaignPage, setCampaignPage] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [closing, setClosing] = useState(null);
  const rates = useFinancialQuery(`/api/fees/rates?page=${ratePage}`, refresh),
    campaigns = useFinancialQuery(
      `/api/campaigns?page=${campaignPage}`,
      refresh,
    );
  async function save(event, path, method, values) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(path, { method, body: JSON.stringify(values) });
      setMessage("Đã lưu thành công.");
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h1>Đơn giá & Quỹ tự nguyện</h1>
      <Feedback
        error={error || rates.error || campaigns.error}
        message={message}
      />
      <div className="two-col">
        {canPrice && (
          <form
            className="card form financial-form"
            onSubmit={(e) => {
              const f = new FormData(e.currentTarget);
              save(e, "/api/fees/rates", "PUT", {
                serviceUnitPrice: Number(f.get("service")),
                managementUnitPrice: Number(f.get("management")),
                effectiveFrom: f.get("date"),
                note: f.get("note"),
              });
            }}
          >
            <h2>Chốt đơn giá</h2>
            <fieldset disabled={busy}>
              <label>
                Dịch vụ (2.500–16.500 đ/m²)
                <input
                  type="number"
                  name="service"
                  min="2500"
                  max="16500"
                  step="1"
                  defaultValue="6000"
                  required
                />
              </label>
              <label>
                Quản lý (từ 7.000 đ/m²)
                <input
                  type="number"
                  name="management"
                  min="7000"
                  max="9999999999"
                  step="1"
                  defaultValue="7500"
                  required
                />
              </label>
              <label>
                Hiệu lực từ
                <input
                  type="date"
                  name="date"
                  defaultValue={todayIsoDate()}
                  required
                />
              </label>
              <label>
                Ghi chú
                <input name="note" maxLength={255} />
              </label>
              <button>Chốt giá</button>
            </fieldset>
            <p className="hint">
              Hóa đơn lấy giá hiệu lực tại đầu kỳ. Giá mới không đổi hóa đơn đã
              phát hành.
            </p>
          </form>
        )}
        {canCampaign && (
          <form
            className="card form financial-form"
            onSubmit={(e) => {
              const f = new FormData(e.currentTarget);
              save(e, "/api/campaigns", "POST", {
                name: f.get("name"),
                fundCode: f.get("code"),
                startDate: f.get("start"),
                endDate: f.get("end"),
                description: f.get("description"),
              });
            }}
          >
            <h2>Tạo đợt vận động</h2>
            <fieldset disabled={busy}>
              <label>
                Tên đợt
                <input name="name" minLength={2} maxLength={150} required />
              </label>
              <label>
                Quỹ
                <select name="code">
                  <option value="KHUYEN_HOC">Khuyến học</option>
                  <option value="VI_NGUOI_NGHEO">Vì người nghèo</option>
                  <option value="BIEN_DAO">Biển đảo</option>
                  <option value="TU_THIEN">Từ thiện</option>
                  <option value="NGUOI_CAO_TUOI">Người cao tuổi</option>
                </select>
              </label>
              <label>
                Bắt đầu
                <input
                  type="date"
                  name="start"
                  defaultValue={todayIsoDate()}
                  required
                />
              </label>
              <label>
                Kết thúc
                <input
                  type="date"
                  name="end"
                  defaultValue={todayIsoDate()}
                  required
                />
              </label>
              <label>
                Mô tả
                <textarea name="description" maxLength={2000} />
              </label>
              <button>Tạo đợt</button>
            </fieldset>
          </form>
        )}
      </div>
      <h2>Lịch sử đơn giá</h2>
      {rates.loading ? (
        <p>Đang tải…</p>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Hiệu lực từ</th>
                  <th>Dịch vụ/m²</th>
                  <th>Quản lý/m²</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {rates.data?.items.map((r) => (
                  <tr key={r.id}>
                    <td>{r.effectiveFrom}</td>
                    <td>{formatVnd(r.serviceUnitPrice)}</td>
                    <td>{formatVnd(r.managementUnitPrice)}</td>
                    <td>{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rates.data?.items.length && <p>Chưa có cấu hình giá.</p>}
          <Pager pagination={rates.data?.pagination} onPage={setRatePage} />
        </>
      )}
      <h2>Các đợt vận động</h2>
      {campaigns.loading ? (
        <p>Đang tải…</p>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Đợt / Quỹ</th>
                  <th>Thời gian</th>
                  <th>Trạng thái</th>
                  <th>Đã đóng góp</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {campaigns.data?.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      {c.name}
                      <small>{c.fundCode}</small>
                    </td>
                    <td>
                      {c.startDate} — {c.endDate}
                    </td>
                    <td>{c.status === "OPEN" ? "Đang mở" : "Đã đóng"}</td>
                    <td>{formatVnd(c.totalContributed)}</td>
                    <td>
                      {canCampaign && c.status === "OPEN" && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => setClosing(c)}
                        >
                          Đóng đợt
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            pagination={campaigns.data?.pagination}
            onPage={setCampaignPage}
          />
        </>
      )}
      {closing && (
        <Modal
          title="Đóng đợt vận động"
          busy={busy}
          onClose={() => setClosing(null)}
        >
          <p>
            Đóng <strong>{closing.name}</strong>? Sau khi đóng sẽ không nhận
            khoản mới và không mở lại. Lịch sử/biên nhận vẫn được giữ.
          </p>
          <button
            disabled={busy}
            onClick={async (e) => {
              await save(e, `/api/campaigns/${closing.id}/status`, "PATCH", {
                status: "CLOSED",
              });
              setClosing(null);
            }}
          >
            Xác nhận đóng
          </button>
        </Modal>
      )}
    </section>
  );
}
