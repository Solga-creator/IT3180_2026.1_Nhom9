import { useFinancialQuery } from "../../hooks/useFinancialQuery.js";
import { useState } from "react";
import { api } from "../../services/api.js";
import { formatVnd, formatBillStatus } from "../../utils/format.js";
import { Feedback, Pager, Modal, PrintDialog } from "./FinancialUI.jsx";
export default function ResidentBillingPanel() {
  const [billPage, setBillPage] = useState(1),
    [contributionPage, setContributionPage] = useState(1),
    [receipts, setReceipts] = useState(null),
    [documents, setDocuments] = useState(null),
    [error, setError] = useState(""),
    [receiptPage, setReceiptPage] = useState(1);
  const bills = useFinancialQuery(`/api/me/bills?page=${billPage}`),
    contributions = useFinancialQuery(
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
        <p>
          Tổng phải thu hợp lệ: {formatVnd(bills.data.totals.totalDue)} · Đã nộp{" "}
          {formatVnd(bills.data.totals.totalPaid)} · Còn nợ{" "}
          <strong>{formatVnd(bills.data.totals.debtAmount)}</strong>
        </p>
      )}
      {bills.loading ? (
        <p>Đang tải hóa đơn…</p>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Kỳ / Phòng</th>
                  <th>Phải thu</th>
                  <th>Còn nợ</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {bills.data?.items.map((b) => (
                  <tr key={b.id}>
                    <td>
                      {b.period} · {b.roomNumberSnapshot}
                      <small>Phiên bản {b.revision}</small>
                    </td>
                    <td>{formatVnd(b.totalDue)}</td>
                    <td>{formatVnd(b.debtAmount)}</td>
                    <td>
                      {b.lifecycleStatus === "CANCELLED"
                        ? "ĐÃ HỦY"
                        : formatBillStatus(b.status)}
                    </td>
                    <td>
                      <button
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
                      <button className="link" onClick={() => loadReceipts(b)}>
                        Biên lai
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager pagination={bills.data?.pagination} onPage={setBillPage} />
        </>
      )}
      <h3>Đóng góp tự nguyện</h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Đợt</th>
              <th>Số tiền</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {contributions.data?.items.map((c) => (
              <tr key={c.id}>
                <td>{c.campaignNameSnapshot}</td>
                <td>{formatVnd(c.amount)}</td>
                <td>{c.status === "VOIDED" ? "ĐÃ HỦY" : "Hợp lệ"}</td>
                <td>
                  <button
                    className="link"
                    onClick={async () => {
                      try {
                        setDocuments([
                          (await api(`/api/me/contributions/${c.id}/receipt`))
                            .receipt,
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
      {receipts && (
        <Modal
          title={`Biên lai kỳ ${receipts.bill.period}`}
          onClose={() => setReceipts(null)}
        >
          {receipts.items.length ? (
            receipts.items.map((payment) => (
              <p key={payment.id}>
                {payment.receiptNumber} · {formatVnd(payment.amount)} ·{" "}
                {payment.status === "VOIDED" ? "ĐÃ HỦY" : "Hợp lệ"}{" "}
                <button
                  className="link"
                  onClick={async () => {
                    try {
                      setDocuments([
                        (await api(`/api/me/payments/${payment.id}/receipt`))
                          .receipt,
                      ]);
                    } catch (err) {
                      setError(err.message);
                    }
                  }}
                >
                  Xem / In
                </button>
              </p>
            ))
          ) : (
            <p>Chưa có khoản thu.</p>
          )}
          <Pager
            pagination={receipts.pagination}
            onPage={(n) => loadReceipts(receipts.bill, n)}
          />
          <small>Trang {receiptPage}</small>
        </Modal>
      )}
      {documents && (
        <PrintDialog documents={documents} onClose={() => setDocuments(null)} />
      )}
    </section>
  );
}
