import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useState } from "react";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import {
  formatDateVN,
  formatFundName,
  formatVnd,
  getCampaignBadgeMeta,
  todayIsoDate,
} from "../utils/format.js";
import { Feedback, Pager, Modal } from "../components/billing/FinancialUI.jsx";
import { Icon } from "../components/ui/Icons.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { ArcGauge, FundTube } from "../components/ui/Visuals.jsx";

const SAMPLE_AREA = 75;

function serviceDialPct(value) {
  return Math.min(100, Math.round((Number(value) / 16500) * 100));
}

function mgmtDialPct(value) {
  return Math.min(100, Math.round((Number(value) / 14000) * 100));
}

function campaignGoal(c) {
  const contributed = Number(c.totalContributed) || 0;
  if (c.status === "CLOSED" && contributed > 0) return contributed;
  return Math.max(contributed * 1.3, 10_000_000);
}

function campaignPct(c) {
  const goal = campaignGoal(c);
  const contributed = Number(c.totalContributed) || 0;
  if (goal <= 0) return 0;
  return Math.min(100, Math.round((contributed / goal) * 100));
}

export default function FeeRatesAndCampaignsPage() {
  const { user } = useAuth();
  const canPrice = ["ADMIN", "ACCOUNTANT"].includes(user.role);
  const canCampaign = ["ADMIN", "BQT", "ACCOUNTANT"].includes(user.role);

  const [refresh, setRefresh] = useState(0);
  const [ratePage, setRatePage] = useState(1);
  const [campaignPage, setCampaignPage] = useState(1);
  const [simService, setSimService] = useState(6000);
  const [simMgmt, setSimMgmt] = useState(7500);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [message, setMessage] = useState("");
  const [closing, setClosing] = useState(null);

  const rates = useFinancialQuery(`/api/fees/rates?page=${ratePage}`, refresh);
  const campaigns = useFinancialQuery(
    `/api/campaigns?page=${campaignPage}`,
    refresh,
  );

  const latestRate = rates.data?.items?.[0];
  const activeService = Number(latestRate?.serviceUnitPrice ?? simService);
  const activeMgmt = Number(latestRate?.managementUnitPrice ?? simMgmt);

  async function save(event, path, method, values, setErr = setError) {
    event.preventDefault();
    setBusy(true);
    setErr("");
    setMessage("");
    try {
      await api(path, { method, body: JSON.stringify(values) });
      setMessage("Đã lưu thành công.");
      setRefresh((v) => v + 1);
      return true;
    } catch (err) {
      setErr(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="page-header dom-pay">
        <div>
          <div className="page-header-title-row">
            <span className="domain-icon-box dom-pay">
              <Icon name="coins" size={20} />
            </span>
            <div>
              <h1 className="page-title">Tài chính &amp; Quỹ</h1>
              <p className="page-subtitle">
                Đơn giá phí bắt buộc trên m² và các đợt đóng góp tự nguyện của cư
                dân.
              </p>
            </div>
          </div>
        </div>
        <div className="page-actions">
          <span className="domain-pill dom-apt">
            <Icon name="floorPlan" size={13} />
            Hiện hành: {formatVnd(activeService + activeMgmt)} / m²
          </span>
        </div>
      </div>

      <Feedback
        error={error || rates.error || campaigns.error}
        message={message}
      />

      <div className="side-by-side-balanced" style={{ marginBottom: "var(--space-5)" }}>
        <div className="surface-card dom-bill">
          <div className="row-actions" style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <h2 style={{ margin: 0 }}>Đơn giá phí bắt buộc (đ/m²)</h2>
            <span className="domain-pill dom-bill">
              <Icon name="invoice" size={13} />
              Đang áp dụng
            </span>
          </div>
          <div className="fee-dial-row">
            <div className="fee-dial-block">
              <ArcGauge
                id="fee-service-arc"
                pct={serviceDialPct(activeService)}
                from="#38bdf8"
                to="#0ea5e9"
                size={168}
                stroke={14}
              >
                <>
                  {Number(activeService).toLocaleString("vi-VN")}
                  <small>đ/m²</small>
                </>
              </ArcGauge>
              <strong>Phí dịch vụ</strong>
              <small>Khung 2.500 – 16.500 đ/m²</small>
              <div className="fee-dial-estimate">
                Ước {formatVnd(Math.round(activeService * SAMPLE_AREA))} / tháng · căn {SAMPLE_AREA} m²
              </div>
            </div>
            <div className="fee-dial-block">
              <ArcGauge
                id="fee-mgmt-arc"
                pct={mgmtDialPct(activeMgmt)}
                from="#a78bfa"
                to="#6366f1"
                size={168}
                stroke={14}
              >
                <>
                  {Number(activeMgmt).toLocaleString("vi-VN")}
                  <small>đ/m²</small>
                </>
              </ArcGauge>
              <strong>Phí quản lý</strong>
              <small>Tối thiểu 7.000 đ/m²</small>
              <div className="fee-dial-estimate">
                Ước {formatVnd(Math.round(activeMgmt * SAMPLE_AREA))} / tháng · căn {SAMPLE_AREA} m²
              </div>
            </div>
          </div>
          <div className="fee-rates-total-bar mono">
            <span>
              {formatVnd(activeService + activeMgmt)} / m² tổng đơn giá
            </span>
            <span>
              Ước {formatVnd(Math.round(activeService * SAMPLE_AREA) + Math.round(activeMgmt * SAMPLE_AREA))}
              /tháng · căn {SAMPLE_AREA} m²
            </span>
          </div>
        </div>

        <div className="surface-card dom-fund">
          <div className="row-actions" style={{ justifyContent: "space-between", marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>Đợt đóng góp tự nguyện</h2>
            <span className="domain-pill dom-fund">
              <Icon name="heart" size={13} />
              {(campaigns.data?.items || []).filter((c) => c.status === "OPEN").length} đang mở
            </span>
          </div>
          <FundCampaignHighlights query={campaigns} />
        </div>
      </div>

      {(canPrice || canCampaign) && (
        <div className="side-by-side-balanced" style={{ marginBottom: "var(--space-6)" }}>
          {canPrice && (
            <form
              className="surface-card financial-form dom-bill"
              style={{ margin: 0 }}
              onSubmit={async (e) => {
                const form = e.currentTarget;
                const f = new FormData(form);
                const ok = await save(e, "/api/fees/rates", "PUT", {
                  serviceUnitPrice: Number(f.get("service")),
                  managementUnitPrice: Number(f.get("management")),
                  effectiveFrom: f.get("date"),
                  note: f.get("note"),
                });
                if (ok) {
                  const noteInput = form.elements.namedItem("note");
                  if (noteInput) noteInput.value = "";
                }
              }}
            >
              <div className="row-actions" style={{ gap: "10px", marginBottom: "var(--space-2)" }}>
                <span className="domain-icon-box dom-bill" style={{ width: 34, height: 34 }}>
                  <Icon name="invoice" size={17} />
                </span>
                <div>
                  <h2 style={{ margin: 0 }}>Chốt đơn giá trên m²</h2>
                  <small>Mô phỏng trực tiếp lên 3 cỡ căn hộ phía trên</small>
                </div>
              </div>
              <fieldset disabled={busy}>
                <div className="form-row-2">
                  <label>
                    Dịch vụ (2.500–16.500 đ/m²)
                    <input
                      type="number"
                      name="service"
                      min="2500"
                      max="16500"
                      step="1"
                      defaultValue="6000"
                      onChange={(e) => setSimService(Number(e.target.value) || 0)}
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
                      onChange={(e) => setSimMgmt(Number(e.target.value) || 0)}
                      required
                    />
                  </label>
                </div>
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
                <div style={{ marginTop: "var(--space-2)" }}>
                  <button type="submit">
                    <Icon name="check" size={16} />
                    <span>Chốt giá</span>
                  </button>
                </div>
              </fieldset>
              <p className="hint" style={{ marginTop: "var(--space-3)", marginBottom: 0 }}>
                Hóa đơn lấy đơn giá hiệu lực tại đầu kỳ. Đơn giá mới không làm
                thay đổi các hóa đơn đã phát hành.
              </p>
            </form>
          )}

          {canCampaign && (
            <form
              className="surface-card financial-form dom-pay"
              style={{ margin: 0 }}
              onSubmit={async (e) => {
                const form = e.currentTarget;
                const f = new FormData(form);
                const ok = await save(e, "/api/campaigns", "POST", {
                  name: f.get("name"),
                  fundCode: f.get("code"),
                  startDate: f.get("start"),
                  endDate: f.get("end"),
                  description: f.get("description"),
                });
                if (ok) form.reset();
              }}
            >
              <div className="row-actions" style={{ gap: "10px", marginBottom: "var(--space-2)" }}>
                <span className="domain-icon-box dom-pay" style={{ width: 34, height: 34 }}>
                  <Icon name="heart" size={17} />
                </span>
                <div>
                  <h2 style={{ margin: 0 }}>Tạo đợt vận động tự nguyện</h2>
                  <small>Phát động quỹ khuyến học, từ thiện, vì người nghèo…</small>
                </div>
              </div>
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
                <div className="form-row-2">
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
                </div>
                <label>
                  Mô tả
                  <textarea name="description" maxLength={2000} />
                </label>
                <div style={{ marginTop: "var(--space-2)" }}>
                  <button type="submit">
                    <Icon name="plus" size={16} />
                    <span>Tạo đợt</span>
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </div>
      )}

      {/* Side-by-Side Histories: Rate Timeline + Voluntary Campaigns */}
      <div className="side-by-side-balanced">
        <div className="surface-card dom-bill">
          <div className="row-actions" style={{ gap: "10px", marginBottom: "var(--space-3)" }}>
            <span className="domain-icon-box dom-bill" style={{ width: 34, height: 34 }}>
              <Icon name="history" size={17} />
            </span>
            <div>
              <h2 style={{ margin: 0 }}>Lịch sử đơn giá</h2>
              <small>Các mốc biểu giá đã áp dụng theo ngày hiệu lực</small>
            </div>
          </div>

          {rates.loading ? (
            <p className="muted">Đang tải lịch sử đơn giá…</p>
          ) : !rates.data?.items.length ? (
            <div className="empty-state">Chưa có cấu hình đơn giá nào.</div>
          ) : (
            <>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Hiệu lực từ</th>
                      <th className="num-col">Dịch vụ/m²</th>
                      <th className="num-col">Quản lý/m²</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rates.data.items.map((r) => (
                      <tr key={r.id}>
                        <td className="mono">{r.effectiveFrom}</td>
                        <td className="num-col">{formatVnd(r.serviceUnitPrice)}</td>
                        <td className="num-col">
                          {formatVnd(r.managementUnitPrice)}
                        </td>
                        <td>{r.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager pagination={rates.data?.pagination} onPage={setRatePage} />
            </>
          )}
        </div>

        <div className="surface-card dom-pay">
          <div className="row-actions" style={{ gap: "10px", marginBottom: "var(--space-3)" }}>
            <span className="domain-icon-box dom-pay" style={{ width: 34, height: 34 }}>
              <Icon name="coins" size={17} />
            </span>
            <div>
              <h2 style={{ margin: 0 }}>Các đợt vận động</h2>
              <small>Tổng quỹ tiếp nhận và trạng thái đóng/mở</small>
            </div>
          </div>

          {campaigns.loading ? (
            <p className="muted">Đang tải các đợt vận động…</p>
          ) : !campaigns.data?.items.length ? (
            <div className="empty-state">Chưa có đợt vận động nào.</div>
          ) : (
            <>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Đợt / Quỹ</th>
                      <th>Thời gian</th>
                      <th>Trạng thái</th>
                      <th className="num-col">Đã đóng góp</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.data.items.map((c) => {
                      const badge = getCampaignBadgeMeta(c);
                      return (
                        <tr key={c.id}>
                          <td>
                            <strong>{c.name}</strong>
                            <small>{formatFundName(c.fundCode)}</small>
                          </td>
                          <td className="mono" style={{ whiteSpace: "nowrap" }}>
                            {formatDateVN(c.startDate)} — {formatDateVN(c.endDate)}
                          </td>
                          <td>
                            <StatusBadge
                              status={badge.status}
                              label={badge.label}
                              tone={badge.tone}
                            />
                          </td>
                          <td className="num-col">
                            <strong>{formatVnd(c.totalContributed)}</strong>
                          </td>
                          <td>
                            {canCampaign && c.status === "OPEN" && (
                              <button
                                type="button"
                                className="secondary"
                                onClick={() => {
                                  setModalError("");
                                  setClosing(c);
                                }}
                              >
                                Đóng đợt
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pager
                pagination={campaigns.data?.pagination}
                onPage={setCampaignPage}
              />
            </>
          )}
        </div>
      </div>

      {closing && (
        <Modal
          title="Đóng đợt vận động"
          busy={busy}
          onClose={() => {
            setModalError("");
            setClosing(null);
          }}
        >
          <Feedback error={modalError} />
          <div className="warning-box">
            Đóng đợt <strong>{closing.name}</strong>? Sau khi đóng sẽ không nhận
            thêm khoản đóng góp mới và không thể mở lại. Lịch sử và biên nhận
            vẫn được lưu giữ đầy đủ.
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={async (e) => {
                const ok = await save(
                  e,
                  `/api/campaigns/${closing.id}/status`,
                  "PATCH",
                  { status: "CLOSED" },
                  setModalError,
                );
                if (ok) setClosing(null);
              }}
            >
              {busy ? "Đang xử lý…" : "Xác nhận đóng"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                setModalError("");
                setClosing(null);
              }}
            >
              Hủy
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

function FundCampaignHighlights({ query }) {
  if (query.loading) {
    return <p className="muted">Đang tải đợt quỹ…</p>;
  }
  const items = (query.data?.items || []).slice(0, 3);
  if (!items.length) {
    return <p className="muted">Chưa có đợt quỹ. Tạo đợt ở biểu mẫu bên dưới.</p>;
  }
  return (
    <div className="fund-campaign-list">
      {items.map((item, index) => {
        const badge = getCampaignBadgeMeta(item);
        const pct = campaignPct(item);
        const goal = campaignGoal(item);
        const done = item.status === "CLOSED" && pct >= 100;
        return (
          <article
            key={item.id}
            className={`fund-campaign-card lift${index === 0 ? " is-hot" : ""}`}
          >
            <div>
              <h3>{item.name}</h3>
              <div className="fund-campaign-meta">
                <CampaignMeta item={item} badge={badge} goal={goal} pct={pct} />
              </div>
              <div className="fund-campaign-actions">
                <StatusBadge status={badge.status} label={badge.label} tone={badge.tone} />
              </div>
            </div>
            <FundTube pct={pct} done={done} tone={index === 0 ? "rose" : "sky"} />
          </article>
        );
      })}
    </div>
  );
}

function CampaignMeta({ item, badge, goal, pct }) {
  return (
    <>
      <span>
        <strong className="mono">{formatVnd(item.totalContributed)}</strong> / {formatVnd(goal)}
      </span>
      <span>{formatFundName(item.fundCode)}</span>
      <span>
        {formatDateVN(item.startDate)} — {formatDateVN(item.endDate)}
      </span>
      <span>{pct}% · {badge.label}</span>
    </>
  );
}
