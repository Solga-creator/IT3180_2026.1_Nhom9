import { useFinancialQuery } from "../../hooks/useFinancialQuery.js";
import { useState } from "react";
import { api } from "../../services/api.js";
import { formatVnd } from "../../utils/format.js";
import { Feedback, Pager, Modal, PrintDialog } from "./FinancialUI.jsx";
import { RoomBadge } from "../ui/RoomBadge.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";

export default function ResidentBillingPanel() {
  const [billPage, setBillPage] = useState(1);
  const [contributionPage, setContributionPage] = useState(1);
  const [receipts, setReceipts] = useState(null);
  const [documents, setDocuments] = useState(null);
  const [error, setError] = useState("");
  const [receiptPage, setReceiptPage] = useState(1);

  const bills = useFinancialQuery(`/api/me/bills?page=${billPage}`);
  const contributions = useFinancialQuery(
    `/api/me/contributions?page=${contributionPage}`,
  );

  async function loadReceipts(bill, page = 1) {
    try {
      const data = await api(`/api/me/bills/${bill.id}/receipts?page=${page}`);
      setReceipts(data);
      setReceiptPage(page);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="resident-financial">
      <h2>Hóa đơn & Biên nhận của hộ</h2>
      <Feedback error={error || bills.error || contributions.error} />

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
          <div className="kpi-card">
            <span className="kpi-label">Còn nợ</span>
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
                          onClick={() =>
                            setDocuments([
                              {
                                bill: b,
                                cancelled: b.lifecycleStatus === "CANCELLED",
                              },
                            ])
                          }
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

      <h3 style={{ marginTop: "var(--space-6)" }}>Đóng góp tự nguyện</h3>
      {contributions.loading ? (
        <p className="muted">Đang tải danh sách đóng góp…</p>
      ) : !contributions.data?.items.length ? (
        <div className="empty-state">Chưa có khoản đóng góp tự nguyện nào.</div>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Đợt vận động</th>
                  <th className="num-col">Số tiền</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {contributions.data.items.map((c) => (
                  <tr key={c.id}>
                    <td>{c.campaignNameSnapshot}</td>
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
          onClose={() => setReceipts(null)}
        >
          {receipts.items.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Biên lai</th>
                    <th className="num-col">Số tiền</th>
                    <th>Trạng thái</th>
                    <th />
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
                          onClick={async () => {
                            try {
                              setDocuments([
                                (
                                  await api(
                                    `/api/me/payments/${payment.id}/receipt`,
                                  )
                                ).receipt,
                              ]);
                            } catch (err) {
                              setError(err.message);
                            }
                          }}
                        >
                          Xem / In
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
            onPage={(n) => loadReceipts(receipts.bill, n)}
          />
          <small className="mono" style={{ marginTop: "var(--space-2)" }}>
            Trang {receiptPage}
          </small>
        </Modal>
      )}

      {documents && (
        <PrintDialog documents={documents} onClose={() => setDocuments(null)} />
      )}
    </section>
  );
}
