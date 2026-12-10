import { useFinancialQuery } from "../../hooks/useFinancialQuery.js";
import { useRef, useState } from "react";
import { api } from "../../services/api.js";
import { buildQuery } from "../../services/billingRequests.mjs";
import {
  formatDateTime,
  formatDateVN,
  formatFundName,
  formatPaymentMethod,
  formatVnd,
  getCampaignBadgeMeta,
} from "../../utils/format.js";
import { Feedback, Pager, Modal, PrintDialog } from "./FinancialUI.jsx";
import { RoomBadge } from "../ui/RoomBadge.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";

export default function ResidentBillingPanel() {
  const [billPage, setBillPage] = useState(1);
  const [campaignPage, setCampaignPage] = useState(1);
  const [campaignStatus, setCampaignStatus] = useState("");
  const [contributionPage, setContributionPage] = useState(1);
  const [receipts, setReceipts] = useState(null);
  const [receiptError, setReceiptError] = useState("");
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [docBusyId, setDocBusyId] = useState(null);
  const receiptSeqRef = useRef(0);
  const [documents, setDocuments] = useState(null);
  const [error, setError] = useState("");

  const bills = useFinancialQuery(`/api/me/bills?page=${billPage}`);
  const campaignQuery = buildQuery({
    page: campaignPage,
    status: campaignStatus,
  });
  const campaigns = useFinancialQuery(
    `/api/campaigns${campaignQuery ? `?${campaignQuery}` : ""}`,
  );
  const contributions = useFinancialQuery(
    `/api/me/contributions?page=${contributionPage}`,
  );

  async function loadReceipts(bill, page = 1, fromModal = false) {
    const seq = ++receiptSeqRef.current;
    setReceiptBusy(true);
    if (fromModal) setReceiptError("");
    else setError("");
    try {
      const data = await api(`/api/me/bills/${bill.id}/receipts?page=${page}`);
      if (seq !== receiptSeqRef.current) return;
      setReceipts(data);
      setReceiptError("");
    } catch (err) {
      if (seq !== receiptSeqRef.current) return;
      if (fromModal) setReceiptError(err.message);
      else setError(err.message);
    } finally {
      if (seq === receiptSeqRef.current) setReceiptBusy(false);
    }
  }

  return (
    <section className="resident-financial">
      <h2>Hóa đơn & Biên nhận của hộ</h2>
      <Feedback
        error={error || bills.error || campaigns.error || contributions.error}
      />

      {bills.data && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Tổng phải thu hợp lệ</span>
            <span className="kpi-value">
              {formatVnd(bills.data.totals.totalDue)}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Đã nộp</span>
            <span className="kpi-value">
              {formatVnd(bills.data.totals.totalPaid)}
            </span>
          </div>
          <div className="kpi-card featured">
            <span className="kpi-label">Còn nợ hiện tại</span>
            <span className="kpi-value">
              {formatVnd(bills.data.totals.debtAmount)}
            </span>
          </div>
        </div>
      )}

      {bills.loading ? (
        <p className="muted">Đang tải danh sách hóa đơn…</p>
      ) : !bills.data?.items.length ? (
        <div className="empty-state" style={{ marginBottom: "var(--space-6)" }}>
          Chưa có hóa đơn nào cho căn hộ.
        </div>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Kỳ / Phòng</th>
                  <th className="num-col">Phải thu</th>
                  <th className="num-col">Còn nợ</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {bills.data.items.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="row-actions">
                        <RoomBadge roomNumber={b.roomNumberSnapshot} />
                        <div>
                          <strong className="mono">{b.period}</strong>
                          <small>Phiên bản {b.revision}</small>
                        </div>
                      </div>
                    </td>
                    <td className="num-col">{formatVnd(b.totalDue)}</td>
                    <td className="num-col">
                      <strong>{formatVnd(b.debtAmount)}</strong>
                    </td>
                    <td>
                      <StatusBadge
                        status={
                          b.lifecycleStatus === "CANCELLED"
                            ? "CANCELLED"
                            : b.status
                        }
                      />
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="link"
                          onClick={async () => {
                            try {
                              setError("");
                              const data = await api(
                                `/api/me/bills/${b.id}/notice`,
                              );
                              setDocuments([data.notice]);
                            } catch (err) {
                              setError(err.message);
                            }
                          }}
                        >
                          Giấy báo
                        </button>
                        <button
                          type="button"
                          className="link"
                          onClick={() => loadReceipts(b)}
                        >
                          Biên lai
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager pagination={bills.data?.pagination} onPage={setBillPage} />
        </>
      )}

      <div
        className="row-actions"
        style={{
          justifyContent: "space-between",
          marginTop: "var(--space-6)",
          marginBottom: "var(--space-2)",
        }}
      >
        <h3 style={{ margin: 0 }}>Các đợt vận động đóng góp tự nguyện</h3>
        <select
          aria-label="Lọc trạng thái đợt vận động"
          value={campaignStatus}
          onChange={(e) => {
            setCampaignStatus(e.target.value);
            setCampaignPage(1);
          }}
          style={{ width: "auto", minWidth: 160 }}
        >
          <option value="">Tất cả đợt</option>
          <option value="OPEN">Đang mở</option>
          <option value="CLOSED">Đã đóng</option>
        </select>
      </div>
      <p className="hint">
        Khoản đóng góp tự nguyện tách riêng hoàn toàn khỏi công nợ phí bắt buộc.
        Cư dân ủng hộ qua Thủ quỹ hoặc Ban quản trị (tiền mặt/chuyển khoản) để
        được ghi nhận biên nhận cho hộ.
      </p>
      {campaigns.loading ? (
        <p className="muted">Đang tải danh sách đợt vận động…</p>
      ) : !campaigns.data?.items?.length ? (
        <div className="empty-state">
          Hiện chưa có đợt vận động đóng góp tự nguyện nào phù hợp bộ lọc.
        </div>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Đợt vận động / Quỹ</th>
                  <th>Thời gian</th>
                  <th>Trạng thái</th>
                  <th className="num-col">Hộ đã ủng hộ</th>
                  <th className="num-col">Tổng quỹ tiếp nhận</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.data.items.map((c) => {
                  const fundLabel = formatFundName(c.fundCode);
                  const badge = getCampaignBadgeMeta(c);
                  return (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <div
                        className="muted"
                        style={{ fontSize: "0.85rem", marginTop: 2 }}
                      >
                        {fundLabel}
                        {c.fundCode && fundLabel !== c.fundCode && (
                          <>
                            {" "}
                            <span className="mono">({c.fundCode})</span>
                          </>
                        )}
                      </div>
                      {c.description && (
                        <p
                          className="hint"
                          style={{ margin: "var(--space-1) 0 0" }}
                        >
                          {c.description}
                        </p>
                      )}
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
                      {c.myContributed > 0 ? (
                        <strong>{formatVnd(c.myContributed)}</strong>
                      ) : (
                        <span className="muted">Chưa đóng góp</span>
                      )}
                    </td>
                    <td className="num-col">{formatVnd(c.totalContributed)}</td>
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

      <h3 style={{ marginTop: "var(--space-6)" }}>Biên nhận đóng góp của hộ</h3>
      {contributions.loading ? (
        <p className="muted">Đang tải danh sách đóng góp…</p>
      ) : !contributions.data?.items.length ? (
        <div className="empty-state">
          Hộ gia đình chưa có khoản đóng góp tự nguyện nào được ghi nhận.
        </div>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Đợt vận động</th>
                  <th>Người nộp / Thời gian</th>
                  <th className="num-col">Số tiền</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {contributions.data.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.campaignNameSnapshot}</strong>
                      {c.fundCodeSnapshot && (
                        <small>{formatFundName(c.fundCodeSnapshot)}</small>
                      )}
                    </td>
                    <td>
                      <div>{c.payerNameSnapshot || "—"}</div>
                      <small className="mono">
                        {formatPaymentMethod(c.paymentMethod)} ·{" "}
                        {formatDateTime(c.contributedAt)}
                      </small>
                    </td>
                    <td className="num-col">{formatVnd(c.amount)}</td>
                    <td>
                      <StatusBadge status={c.status} />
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
                                  `/api/me/contributions/${c.id}/receipt`,
                                )
                              ).receipt,
                            ]);
                          } catch (err) {
                            setError(err.message);
                          }
                        }}
                      >
                        Biên nhận
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            pagination={contributions.data?.pagination}
            onPage={setContributionPage}
          />
        </>
      )}

      {receipts && (
        <Modal
          title={`Biên lai kỳ ${receipts.bill.period}`}
          busy={receiptBusy}
          onClose={() => {
            setReceiptError("");
            setReceipts(null);
          }}
        >
          <Feedback error={receiptError} />
          {receipts.items.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Biên lai</th>
                    <th className="num-col">Số tiền</th>
                    <th>Trạng thái</th>
                    <th>
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {receipts.items.map((payment) => (
                    <tr key={payment.id}>
                      <td className="mono">{payment.receiptNumber}</td>
                      <td className="num-col">{formatVnd(payment.amount)}</td>
                      <td>
                        <StatusBadge status={payment.status} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="link"
                          disabled={docBusyId === payment.id || receiptBusy}
                          onClick={async () => {
                            setDocBusyId(payment.id);
                            setReceiptError("");
                            try {
                              setDocuments([
                                (
                                  await api(
                                    `/api/me/payments/${payment.id}/receipt`,
                                  )
                                ).receipt,
                              ]);
                            } catch (err) {
                              setReceiptError(err.message);
                            } finally {
                              setDocBusyId(null);
                            }
                          }}
                        >
                          {docBusyId === payment.id ? "Đang mở…" : "Xem / In"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">Chưa có khoản thu cho kỳ này.</p>
          )}
          <Pager
            pagination={receipts.pagination}
            onPage={(n) => loadReceipts(receipts.bill, n, true)}
          />
        </Modal>
      )}

      {documents && (
        <PrintDialog documents={documents} onClose={() => setDocuments(null)} />
      )}
    </section>
  );
}
