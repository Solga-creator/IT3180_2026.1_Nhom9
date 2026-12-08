import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import {
  currentPeriodCode,
  formatVnd,
  formatDateTime,
} from "../utils/format.js";
import { readIntent, pendingKey } from "../services/billingRequests.mjs";
import {
  Feedback,
  Pager,
  PrintDialog,
} from "../components/billing/FinancialUI.jsx";
import BillPanel, { VoidDialog } from "../components/billing/BillPanel.jsx";
import ContributionForm from "../components/billing/ContributionForm.jsx";
export default function PaymentsAndContributionsPage() {
  const { user } = useAuth(),
    canContribute = ["ADMIN", "BQT", "TREASURER"].includes(user.role),
    [params, setParams] = useSearchParams(),
    p = params.get("period") || currentPeriodCode();
  const [page, setPage] = useState(1),
    [contributionPage, setContributionPage] = useState(1),
    [refresh, setRefresh] = useState(0),
    [active, setActive] = useState(null),
    [documents, setDocuments] = useState(null),
    [voiding, setVoiding] = useState(null),
    [error, setError] = useState("");
  const bills = useFinancialQuery(
      `/api/billing-periods/${p}/bills?unpaidOnly=true&page=${page}`,
      refresh,
    ),
    campaigns = useFinancialQuery("/api/campaigns?pageSize=100", refresh),
    apartments = useFinancialQuery("/api/apartments"),
    contributions = useFinancialQuery(
      `/api/contributions?page=${contributionPage}`,
      refresh,
    ),
    pending = readIntent(sessionStorage, pendingKey(user.id, "payment"));
  return (
    <section>
      <h1>Thu phí & Đóng góp</h1>
      <Feedback
        error={
          error ||
          bills.error ||
          campaigns.error ||
          apartments.error ||
          contributions.error
        }
      />
      <h2>Thu phí bắt buộc</h2>
      {pending && (
        <p role="status">
          Có yêu cầu thu {formatVnd(pending.payload.amount)} đang chờ xác định
          kết quả.{" "}
          <button
            onClick={async () => {
              try {
                setActive(
                  (await api(`/api/bills/${pending.payload.billId}/notice`))
                    .notice.bill,
                );
              } catch (err) {
                setError(err.message);
              }
            }}
          >
            Tiếp tục đúng yêu cầu đang chờ
          </button>
        </p>
      )}
      <label>
        Kỳ thu
        <input
          type="month"
          value={p}
          onChange={(e) => {
            if (e.target.value) {
              setPage(1);
              setParams({ period: e.target.value });
            }
          }}
        />
      </label>
      {bills.loading ? (
        <p>Đang tải…</p>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th>Kỳ</th>
                  <th>Còn nợ</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {bills.data?.items.map((b) => (
                  <tr key={b.id}>
                    <td>
                      {b.roomNumberSnapshot}
                      <small>{b.payerNameSnapshot}</small>
                    </td>
                    <td>{b.period}</td>
                    <td>{formatVnd(b.debtAmount)}</td>
                    <td>
                      <button onClick={() => setActive(b)}>
                        Chi tiết / Thu tiền
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!bills.data?.items.length && (
            <p>Không có hóa đơn còn nợ trong kỳ.</p>
          )}
          <Pager pagination={bills.data?.pagination} onPage={setPage} />
        </>
      )}
      {canContribute && !campaigns.loading && !apartments.loading && (
        <ContributionForm
          campaigns={campaigns.data?.items || []}
          apartments={apartments.data?.apartments || []}
          onSaved={(data) => {
            setRefresh((v) => v + 1);
            setDocuments([
              {
                contribution: data.contribution,
                voided: data.contribution.status === "VOIDED",
              },
            ]);
          }}
        />
      )}
      <h2>Lịch sử đóng góp</h2>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Phòng / Người nộp</th>
              <th>Đợt</th>
              <th>Số tiền</th>
              <th>Thời gian</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {contributions.data?.items.map((c) => (
              <tr key={c.id}>
                <td>
                  {c.roomNumberSnapshot}
                  <small>{c.payerNameSnapshot}</small>
                </td>
                <td>{c.campaignNameSnapshot}</td>
                <td>{formatVnd(c.amount)}</td>
                <td>{formatDateTime(c.contributedAt)}</td>
                <td>{c.status === "VOIDED" ? "ĐÃ HỦY" : "Hợp lệ"}</td>
                <td>
                  <button
                    className="link"
                    onClick={async () => {
                      try {
                        setDocuments([
                          (await api(`/api/contributions/${c.id}/receipt`))
                            .receipt,
                        ]);
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                  >
                    In lại
                  </button>
                  {canContribute && c.status === "VALID" && (
                    <button className="link" onClick={() => setVoiding(c)}>
                      Hủy
                    </button>
                  )}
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
      {active && (
        <BillPanel
          bill={active}
          onClose={() => setActive(null)}
          onChange={() => setRefresh((v) => v + 1)}
          onPrint={setDocuments}
        />
      )}
      {voiding && (
        <VoidDialog
          kind="contributions"
          id={voiding.id}
          onClose={() => setVoiding(null)}
          onSaved={() => setRefresh((v) => v + 1)}
        />
      )}
      {documents && (
        <PrintDialog documents={documents} onClose={() => setDocuments(null)} />
      )}
    </section>
  );
}
