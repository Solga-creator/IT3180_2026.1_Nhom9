import { useFinancialQuery } from "../../hooks/useFinancialQuery.js";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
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
import { StatusBadge } from "../ui/StatusBadge.jsx";

function billVisual(b) {
  if (b.lifecycleStatus === "CANCELLED") {
    return { tone: "slate", icon: "close", title: `Kỳ ${b.period} · Đã huỷ`, badge: "CANCELLED" };
  }
  if (b.status === "PAID") {
    return { tone: "green", icon: "checkCircle", title: `Đã nộp ${formatVnd(b.totalPaid)}`, badge: "PAID" };
  }
  if (b.status === "PARTIAL") {
    return { tone: "amber", icon: "clock", title: `Kỳ ${b.period} · Nộp một phần`, badge: "PARTIAL" };
  }
  return { tone: "rose", icon: "alert", title: `Kỳ ${b.period} · Chưa nộp`, badge: "UNPAID" };
}

export default function ResidentBillingPanel({ compact = false }) {
  const [tab, setTab] = useState("bills");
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

  async function openNotice(b) {
    try {
      setError("");
      const data = await api(`/api/me/bills/${b.id}/notice`);
      setDocuments([data.notice]);
    } catch (err) {
      setError(err.message);
    }
  }

  const totalDue = Number(bills.data?.totals?.totalDue || 0);
  const totalPaid = Number(bills.data?.totals?.totalPaid || 0);
  const paidPct =
    totalDue > 0 ? Math.min(100, Math.round((totalPaid / totalDue) * 100)) : 100;
  const limit = compact ? 3 : Infinity;
  const billItems = (bills.data?.items || []).slice(0, limit);
  const campaignItems = (campaigns.data?.items || []).slice(0, limit);
  const contributionItems = (contributions.data?.items || []).slice(0, limit);

  return (
    <section className={`card resident-financial${compact ? " is-compact" : ""}`}>
      <div className="card-head">
        <div>
          <h2 className="card-title">Hoá đơn &amp; Biên nhận</h2>
          {bills.data && (
            <p className="card-sub">
              Đã hoàn thành {paidPct}% nghĩa vụ phí · Còn nợ{" "}
              <strong className="mono">{formatVnd(bills.data.totals.debtAmount)}</strong>
            </p>
          )}
        </div>
        {!compact && (
          <div className="segmented" role="tablist" aria-label="Loại chứng từ">
            {[
              { id: "bills", label: "Hoá đơn" },
              { id: "funds", label: "Quỹ" },
              { id: "receipts", label: "Biên nhận" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? "active" : ""}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <Feedback
        error={error || bills.error || campaigns.error || contributions.error}
      />

      {!compact && bills.data && (
        <div className="paid-progress">
          <div className="row-between">
            <span className="muted">Tiến độ thanh toán phí bắt buộc lũy kế</span>
            <strong className="mono">
              {formatVnd(totalPaid)} / {formatVnd(totalDue)}
            </strong>
          </div>
          <div className="meter">
            <span style={{ width: `${paidPct}%`, background: "var(--gradient-collect)" }} />
          </div>
        </div>
      )}

      {tab === "bills" && (
        <div className="doc-cards">
          {bills.loading ? (
            <p className="muted">Đang tải danh sách hóa đơn…</p>
          ) : !billItems.length ? (
            <div className="empty-state">
              <Icon name="invoice" size={22} />
              <span>Chưa có hóa đơn nào cho căn hộ.</span>
            </div>
          ) : (
            billItems.map((b) => {
              const v = billVisual(b);
              const pct =
                Number(b.totalDue) > 0
                  ? Math.min(100, Math.round((Number(b.totalPaid) / Number(b.totalDue)) * 100))
                  : 0;
              return (
                <article key={b.id} className={`doc-card tone-${v.tone} lift`}>
                  <span className="doc-card-icon">
                    <Icon name={v.icon} size={18} />
                  </span>
                  <div className="doc-card-body">
                    <small>
                      Phí quản lý &amp; dịch vụ · Kỳ {b.period}
                      {b.revision > 1 ? ` · bản v${b.revision}` : ""}
                    </small>
                    <strong>{v.title}</strong>
                    {b.status === "PARTIAL" && b.lifecycleStatus !== "CANCELLED" && (
                      <>
                        <div className="meter thin">
                          <span style={{ width: `${pct}%`, background: "var(--amber)" }} />
                        </div>
                        <div className="row-between doc-card-figures">
                          <span>
                            Đã nộp <b className="mono">{formatVnd(b.totalPaid)}</b> /{" "}
                            {formatVnd(b.totalDue)}
                          </span>
                          <span>
                            Còn lại: <b className="mono">{formatVnd(b.debtAmount)}</b>
                          </span>
                        </div>
                      </>
                    )}
                    {b.status === "UNPAID" && b.lifecycleStatus !== "CANCELLED" && (
                      <span className="doc-card-figures">
                        Phải nộp <b className="mono">{formatVnd(b.debtAmount)}</b>
                      </span>
                    )}
                    <div className="row-actions doc-card-actions">
                      <button type="button" className="link" onClick={() => openNotice(b)}>
                        <Icon name="fileText" size={14} />
                        <span>Giấy báo</span>
                      </button>
                      <button type="button" className="link" onClick={() => loadReceipts(b)}>
                        <Icon name="receipt" size={14} />
                        <span>Biên lai</span>
                      </button>
                    </div>
                  </div>
                  <StatusBadge status={v.badge} />
                </article>
              );
            })
          )}
          {!compact && <Pager pagination={bills.data?.pagination} onPage={setBillPage} />}
        </div>
      )}

      {tab === "funds" && (
        <div className="doc-cards">
          {!compact && (
            <div className="row-between">
              <span className="hint" style={{ margin: 0 }}>
                Quỹ tự nguyện tách riêng hoàn toàn khỏi công nợ phí bắt buộc.
              </span>
              <select
                aria-label="Lọc trạng thái đợt vận động"
                value={campaignStatus}
                onChange={(e) => {
                  setCampaignStatus(e.target.value);
                  setCampaignPage(1);
                }}
                style={{ width: "auto", minWidth: 150 }}
              >
                <option value="">Tất cả đợt</option>
                <option value="OPEN">Đang mở</option>
                <option value="CLOSED">Đã đóng</option>
              </select>
            </div>
          )}
          {campaigns.loading ? (
            <p className="muted">Đang tải danh sách đợt vận động…</p>
          ) : !campaignItems.length ? (
            <div className="empty-state">
              <Icon name="handHeart" size={22} />
              <span>Hiện chưa có đợt vận động đóng góp tự nguyện nào phù hợp bộ lọc.</span>
            </div>
          ) : (
            campaignItems.map((c) => {
              const badge = getCampaignBadgeMeta(c);
              const gave = c.myContributed > 0;
              return (
                <article key={c.id} className={`doc-card tone-${gave ? "coral" : "slate"} lift`}>
                  <span className="doc-card-icon">
                    <Icon name="handHeart" size={18} />
                  </span>
                  <div className="doc-card-body">
                    <strong>{c.name}</strong>
                    <span className="doc-card-figures">
                      {gave ? (
                        <>
                          Đã ủng hộ <b className="mono">{formatVnd(c.myContributed)}</b>
                        </>
                      ) : (
                        "Hộ chưa đóng góp"
                      )}{" "}
                      · {formatFundName(c.fundCode)}
                    </span>
                    <small>
                      {formatDateVN(c.startDate)} — {formatDateVN(c.endDate)} · Tổng quỹ{" "}
                      <span className="mono">{formatVnd(c.totalContributed)}</span>
                    </small>
                  </div>
                  <StatusBadge status={badge.status} label={badge.label} tone={badge.tone} />
                </article>
              );
            })
          )}
          {!compact && (
            <Pager pagination={campaigns.data?.pagination} onPage={setCampaignPage} />
          )}
        </div>
      )}

      {tab === "receipts" && (
        <div className="doc-cards">
          {contributions.loading ? (
            <p className="muted">Đang tải danh sách đóng góp…</p>
          ) : !contributionItems.length ? (
            <div className="empty-state">
              Hộ gia đình chưa có khoản đóng góp tự nguyện nào được ghi nhận.
            </div>
          ) : (
            contributionItems.map((c) => (
              <article key={c.id} className="doc-card tone-coral lift">
                <span className="doc-card-icon">
                  <Icon name="receipt" size={18} />
                </span>
                <div className="doc-card-body">
                  <small>{c.fundCodeSnapshot ? formatFundName(c.fundCodeSnapshot) : "Quỹ tự nguyện"}</small>
                  <strong>
                    {c.campaignNameSnapshot} · <span className="mono">{formatVnd(c.amount)}</span>
                  </strong>
                  <small className="mono">
                    {c.payerNameSnapshot || "—"} · {formatPaymentMethod(c.paymentMethod)} ·{" "}
                    {formatDateTime(c.contributedAt)}
                  </small>
                  <div className="row-actions doc-card-actions">
                    <button
                      type="button"
                      className="link"
                      onClick={async () => {
                        try {
                          setDocuments([
                            (await api(`/api/me/contributions/${c.id}/receipt`)).receipt,
                          ]);
                        } catch (err) {
                          setError(err.message);
                        }
                      }}
                    >
                      <Icon name="download" size={14} />
                      <span>Biên nhận</span>
                    </button>
                  </div>
                </div>
                <StatusBadge status={c.status} />
              </article>
            ))
          )}
          {!compact && (
            <Pager
              pagination={contributions.data?.pagination}
              onPage={setContributionPage}
            />
          )}
        </div>
      )}

      {compact && tab === "bills" && contributionItems.length > 0 && (
        <div className="doc-cards" style={{ marginTop: 10 }}>
          {contributionItems.slice(0, 1).map((c) => (
            <article key={c.id} className="doc-card tone-coral lift">
              <span className="doc-card-icon">
                <Icon name="handHeart" size={18} />
              </span>
              <div className="doc-card-body">
                <small>Quỹ tự nguyện</small>
                <strong>
                  {c.campaignNameSnapshot} · <span className="mono">{formatVnd(c.amount)}</span>
                </strong>
              </div>
              <StatusBadge
                status={c.status}
                label={c.status === "VOIDED" ? "Đã hủy" : "Đã đóng góp"}
                tone={c.status === "VOIDED" ? "negative" : "positive"}
              />
            </article>
          ))}
        </div>
      )}

      {compact && (
        <div className="doc-footer" style={{ gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Link to="/my-bills" className="btn secondary" style={{ justifyContent: "center" }}>
            <Icon name="wallet" size={15} />
            <span>Xem hóa đơn &amp; công nợ</span>
          </Link>
          <Link to="/my-bills" className="btn secondary" style={{ justifyContent: "center" }}>
            <Icon name="download" size={15} />
            <span>Xem biên lai &amp; đóng góp</span>
          </Link>
        </div>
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
