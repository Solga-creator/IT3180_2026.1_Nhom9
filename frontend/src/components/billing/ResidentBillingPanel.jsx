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
import { Icon } from "../ui/Icons.jsx";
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

  const totalDue = Number(bills.data?.totals?.totalDue || 0);
  const totalPaid = Number(bills.data?.totals?.totalPaid || 0);
  const paidPct =
    totalDue > 0 ? Math.min(100, Math.round((totalPaid / totalDue) * 100)) : 100;

  return (
    <section className="resident-financial">
      <div className="row-actions" style={{ justifyContent: "space-between", marginBottom: "var(--space-3)" }}>
        <div className="row-actions" style={{ gap: "10px" }}>
          <span className="domain-icon-box dom-bill">
            <Icon name="invoice" size={20} />
          </span>
          <div>
            <h2 style={{ margin: 0 }}>Hóa đơn &amp; Biên nhận của hộ</h2>
            <small>
              Đối soát hóa đơn phí dịch vụ, quản lý hàng tháng và các quỹ đóng góp tự nguyện
            </small>
          </div>
        </div>
        {bills.data && (
          <span className="domain-pill dom-bill">
            <Icon name="checkCircle" size={13} />
            Đã hoàn thành {paidPct}% nghĩa vụ phí
          </span>
        )}
      </div>

      <Feedback
        error={error || bills.error || campaigns.error || contributions.error}
      />

      {bills.data && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card dom-bill">
              <div className="kpi-card-top">
                <span className="kpi-label">Tổng phải thu hợp lệ</span>
                <span className="domain-icon-box dom-bill" style={{ width: 30, height: 30, borderRadius: 8 }}>
                  <Icon name="invoice" size={15} />
                </span>
              </div>
              <span className="kpi-value">
                {formatVnd(bills.data.totals.totalDue)}
              </span>
            </div>
            <div className="kpi-card dom-pay">
              <div className="kpi-card-top">
                <span className="kpi-label">Đã nộp</span>
                <span className="domain-icon-box dom-pay" style={{ width: 30, height: 30, borderRadius: 8 }}>
                  <Icon name="wallet" size={15} />
                </span>
              </div>
              <span className="kpi-value">
                {formatVnd(bills.data.totals.totalPaid)}
              </span>
            </div>
            <div className="kpi-card featured">
              <div className="kpi-card-top">
                <span className="kpi-label">Còn nợ hiện tại</span>
                <Icon name="receipt" size={17} />
              </div>
              <span className="kpi-value">
                {formatVnd(bills.data.totals.debtAmount)}
              </span>
            </div>
          </div>

          <div
            className="surface-card"
            style={{ padding: "12px 16px", marginBottom: "var(--space-5)" }}
          >
            <div
              className="row-actions"
              style={{
                justifyContent: "space-between",
                fontSize: "0.82rem",
                marginBottom: "6px",
              }}
            >
              <span className="muted">Tiến độ thanh toán phí bắt buộc lũy kế</span>
              <strong className="mono">{paidPct}% đã thanh toán</strong>
            </div>
            <div className="analytics-meter-track">
              <div
                className="analytics-meter-fill"
                style={{
                  width: `${paidPct}%`,
                  background: "linear-gradient(90deg, #059669, #0d9488)",
                }}
              />
            </div>
          </div>
        </>
      )}

      {/* Side-by-Side Layout: Left = Mandatory Invoices (Hoá đơn) | Right = Voluntary Campaigns & Receipts */}
      <div className="side-by-side-balanced">
        <div className="surface-card dom-bill">
          <div className="row-actions" style={{ gap: "10px", marginBottom: "var(--space-3)" }}>
            <span className="domain-icon-box dom-bill" style={{ width: 34, height: 34 }}>
              <Icon name="receipt" size={17} />
            </span>
            <div>
              <h3 style={{ margin: 0 }}>Hóa đơn phí bắt buộc theo kỳ</h3>
              <small>Xem giấy báo chi tiết từng khoản và tải biên lai thu tiền</small>
            </div>
          </div>

          {bills.loading ? (
            <p className="muted">Đang tải danh sách hóa đơn…</p>
          ) : !bills.data?.items.length ? (
            <div className="empty-state">
              <Icon name="invoice" size={22} />
              <span>Chưa có hóa đơn nào cho căn hộ.</span>
            </div>
          ) : (
            <>
              <div style={{ display: "grid", gap: "10px" }}>
                {bills.data.items.map((b) => (
                  <article key={b.id} className="invoice-ticket-card dom-bill">
                    <div
                      className="row-actions"
                      style={{ justifyContent: "space-between", marginBottom: "8px" }}
                    >
                      <div className="row-actions">
                        <Icon name="invoice" size={16} />
                        <RoomBadge roomNumber={b.roomNumberSnapshot} />
                        <strong className="mono">Kỳ {b.period}</strong>
                        <small className="mono">v{b.revision}</small>
                      </div>
                      <StatusBadge
                        status={
                          b.lifecycleStatus === "CANCELLED"
                            ? "CANCELLED"
                            : b.status
                        }
                      />
                    </div>

                    <div
                      className="row-actions"
                      style={{
                        justifyContent: "space-between",
                        fontSize: "0.86rem",
                        paddingTop: "8px",
                        borderTop: "1px dashed var(--border-hairline)",
                      }}
                    >
                      <div>
                        <span className="muted">Phải thu: </span>
                        <span className="mono">{formatVnd(b.totalDue)}</span>
                        {" · "}
                        <span className="muted">Còn nợ: </span>
                        <strong className="mono">{formatVnd(b.debtAmount)}</strong>
                      </div>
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
                          <Icon name="fileText" size={14} />
                          <span>Giấy báo</span>
                        </button>
                        <button
                          type="button"
                          className="link"
                          onClick={() => loadReceipts(b)}
                        >
                          <Icon name="receipt" size={14} />
                          <span>Biên lai</span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <Pager pagination={bills.data?.pagination} onPage={setBillPage} />
            </>
          )}
        </div>

        <div style={{ display: "grid", gap: "var(--space-4)", minWidth: 0 }}>
          <div className="surface-card dom-pay">
            <div
              className="row-actions"
              style={{
                justifyContent: "space-between",
                marginBottom: "var(--space-2)",
              }}
            >
              <div className="row-actions" style={{ gap: "10px" }}>
                <span className="domain-icon-box dom-pay" style={{ width: 34, height: 34 }}>
                  <Icon name="heart" size={17} />
                </span>
                <div>
                  <h3 style={{ margin: 0 }}>Các đợt vận động tự nguyện</h3>
                  <small>Tách riêng hoàn toàn khỏi công nợ phí bắt buộc</small>
                </div>
              </div>
              <select
                aria-label="Lọc trạng thái đợt vận động"
                value={campaignStatus}
                onChange={(e) => {
                  setCampaignStatus(e.target.value);
                  setCampaignPage(1);
                }}
                style={{ width: "auto", minWidth: 144 }}
              >
                <option value="">Tất cả đợt</option>
                <option value="OPEN">Đang mở</option>
                <option value="CLOSED">Đã đóng</option>
              </select>
            </div>

            {campaigns.loading ? (
              <p className="muted">Đang tải danh sách đợt vận động…</p>
            ) : !campaigns.data?.items?.length ? (
              <div className="empty-state">
                <Icon name="coins" size={22} />
                <span>Hiện chưa có đợt vận động đóng góp tự nguyện nào phù hợp bộ lọc.</span>
              </div>
            ) : (
              <>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Đợt vận động / Quỹ</th>
                        <th>Trạng thái</th>
                        <th className="num-col">Hộ đã ủng hộ</th>
                        <th className="num-col">Tổng quỹ</th>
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
                              <small>
                                {fundLabel} ·{" "}
                                <span className="mono">
                                  {formatDateVN(c.startDate)} — {formatDateVN(c.endDate)}
                                </span>
                              </small>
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
          </div>

          <div className="surface-card dom-pay">
            <div className="row-actions" style={{ gap: "10px", marginBottom: "var(--space-3)" }}>
              <span className="domain-icon-box dom-pay" style={{ width: 34, height: 34 }}>
                <Icon name="coins" size={17} />
              </span>
              <div>
                <h3 style={{ margin: 0 }}>Biên nhận đóng góp của hộ</h3>
                <small>Chứng từ ghi nhận các khoản ủng hộ của gia đình</small>
              </div>
            </div>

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
                              <Icon name="receipt" size={14} />
                              <span>Biên nhận</span>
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
          </div>
        </div>
      </div>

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
