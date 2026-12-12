import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import {
  currentPeriodCode,
  formatVnd,
  formatDateTime,
} from "../utils/format.js";
import {
  clearIntent,
  defaultIntentStorage,
  readIntent,
  pendingKey,
} from "../services/billingRequests.mjs";
import {
  Feedback,
  Pager,
  PrintDialog,
} from "../components/billing/FinancialUI.jsx";
import BillPanel, { VoidDialog } from "../components/billing/BillPanel.jsx";
import ContributionForm from "../components/billing/ContributionForm.jsx";
import { Icon } from "../components/ui/Icons.jsx";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

export default function PaymentsAndContributionsPage() {
  const { user, logout } = useAuth();
  const canCollect = ["ADMIN", "TREASURER"].includes(user.role);
  const canContribute = ["ADMIN", "BQT", "TREASURER"].includes(user.role);
  const [params, setParams] = useSearchParams();
  const p = params.get("period") || currentPeriodCode();

  const [page, setPage] = useState(1);
  const [prevPeriod, setPrevPeriod] = useState(p);
  if (prevPeriod !== p) {
    setPrevPeriod(p);
    if (page !== 1) setPage(1);
  }
  const [contributionPage, setContributionPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [, setIntentVersion] = useState(0);
  const [confirmDiscardPending, setConfirmDiscardPending] = useState(false);
  const [pendingSessionExpired, setPendingSessionExpired] = useState(false);
  const [pendingNotFound, setPendingNotFound] = useState(false);
  const [pendingBusy, setPendingBusy] = useState(false);
  const [active, setActive] = useState(null);
  const [documents, setDocuments] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const [error, setError] = useState("");

  const bills = useFinancialQuery(
    `/api/billing-periods/${p}/bills?unpaidOnly=true&page=${page}`,
    refresh,
  );
  const apartments = useFinancialQuery("/api/apartments");
  const contributions = useFinancialQuery(
    `/api/contributions?page=${contributionPage}`,
    refresh,
  );

  const storage = useMemo(() => defaultIntentStorage(), []);
  const pending = readIntent(storage, pendingKey(user.id, "payment"));

  return (
    <section>
      <div className="page-header dom-pay">
        <div>
          <div className="page-header-title-row">
            <span className="domain-icon-box dom-pay">
              <Icon name="wallet" size={20} />
            </span>
            <div>
              <h1 className="page-title">Bàn thu ngân · Thu phí &amp; Đóng góp</h1>
              <p className="page-subtitle">
                Ghi nhận thu phí bắt buộc theo kỳ (bên trái) song song với tiếp nhận
                ủng hộ quỹ tự nguyện &amp; cấp biên nhận (bên phải).
              </p>
            </div>
          </div>
        </div>
        <div className="page-actions">
          <span className="domain-pill dom-bill">
            <Icon name="invoice" size={13} />
            Còn nợ kỳ {p}: {bills.data?.pagination?.totalItems ?? 0} căn
          </span>
          <span className="domain-pill dom-pay">
            <Icon name="heart" size={13} />
            Đóng góp: {contributions.data?.pagination?.totalItems ?? 0} lượt
          </span>
        </div>
      </div>

      <Feedback
        error={
          error || bills.error || apartments.error || contributions.error
        }
      />

      {pending && (
        <div className="warning-box" role="status">
          <div
            className="row-actions"
            style={{ justifyContent: "space-between" }}
          >
            <span>
              Có yêu cầu thu{" "}
              <strong className="mono">
                {formatVnd(pending.payload.amount)}
              </strong>{" "}
              cho hóa đơn{" "}
              <strong className="mono">#{pending.payload.billId}</strong> đang
              chờ xác định kết quả.
            </span>
            <div className="row-actions">
              <button
                type="button"
                disabled={pendingBusy}
                onClick={async () => {
                  setPendingBusy(true);
                  setError("");
                  setPendingSessionExpired(false);
                  setPendingNotFound(false);
                  try {
                    const data = await api(
                      `/api/bills/${pending.payload.billId}/notice`,
                      { suppressUnauthorizedHandler: true },
                    );
                    setActive(data.notice.bill);
                  } catch (err) {
                    if (err.status === 401) {
                      setPendingSessionExpired(true);
                      setError(
                        "Phiên đăng nhập đã hết hạn. Mã yêu cầu thu tiền đang chờ vẫn được giữ an toàn — vui lòng đăng nhập lại rồi bấm tiếp tục để đối soát.",
                      );
                    } else if (err.status === 404) {
                      setPendingNotFound(true);
                      setError(
                        `Không tìm thấy hóa đơn #${pending.payload.billId} trên hệ thống. Bạn có thể hủy yêu cầu treo sau khi kiểm tra lại lịch sử.`,
                      );
                    } else {
                      setError(err.message);
                    }
                  } finally {
                    setPendingBusy(false);
                  }
                }}
              >
                {pendingBusy
                  ? "Đang mở…"
                  : "Tiếp tục đúng yêu cầu đang chờ"}
              </button>
              {pendingSessionExpired && (
                <button
                  type="button"
                  className="secondary"
                  disabled={pendingBusy}
                  onClick={() => logout()}
                >
                  Đăng nhập lại
                </button>
              )}
              {(!canCollect || pendingNotFound) &&
                !pendingSessionExpired &&
                !confirmDiscardPending && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setConfirmDiscardPending(true)}
                  >
                    Hủy yêu cầu treo
                  </button>
                )}
            </div>
          </div>
          {(!canCollect || pendingNotFound) &&
            !pendingSessionExpired &&
            confirmDiscardPending && (
              <div style={{ marginTop: "var(--space-3)" }}>
                <p style={{ marginBottom: "var(--space-2)" }}>
                  {pendingNotFound
                    ? "Hóa đơn gắn với yêu cầu treo không còn tồn tại trên hệ thống. Chỉ hủy yêu cầu treo sau khi đã đối soát."
                    : "Tài khoản của bạn hiện không còn quyền thu phí. Chỉ hủy yêu cầu treo sau khi đã đối soát lịch sử hóa đơn."}
                </p>
                <div className="row-actions">
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      clearIntent(storage, pendingKey(user.id, "payment"));
                      setConfirmDiscardPending(false);
                      setPendingNotFound(false);
                      setError("");
                      setIntentVersion((v) => v + 1);
                    }}
                  >
                    Xác nhận hủy yêu cầu treo
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setConfirmDiscardPending(false)}
                  >
                    Giữ lại
                  </button>
                </div>
              </div>
            )}
        </div>
      )}

      {/* Side-by-Side Cashier Workspace: Mandatory Fee Desk + Voluntary Fund Desk */}
      <div className="side-by-side-balanced" style={{ marginBottom: "var(--space-6)" }}>
        <div className="surface-card dom-bill">
          <div
            className="row-actions"
            style={{ justifyContent: "space-between", marginBottom: "var(--space-3)" }}
          >
            <div className="row-actions" style={{ gap: "10px" }}>
              <span className="domain-icon-box dom-bill" style={{ width: 34, height: 34 }}>
                <Icon name="invoice" size={17} />
              </span>
              <div>
                <h2 style={{ margin: 0 }}>Thu phí bắt buộc</h2>
                <small>Danh sách căn hộ còn dư nợ trong kỳ</small>
              </div>
            </div>

            <label style={{ margin: 0, minWidth: 140 }}>
              <span className="sr-only">Kỳ thu</span>
              <input
                type="month"
                aria-label="Kỳ thu"
                value={p}
                onChange={(e) => {
                  if (e.target.value) {
                    setPage(1);
                    setParams({ period: e.target.value });
                  }
                }}
              />
            </label>
          </div>

          {bills.loading ? (
            <p className="muted">Đang tải hóa đơn còn nợ…</p>
          ) : !bills.data?.items.length ? (
            <div className="empty-state">
              <Icon name="checkCircle" size={24} />
              <span>Không có hóa đơn còn nợ trong kỳ {p}.</span>
            </div>
          ) : (
            <>
              <div style={{ display: "grid", gap: "10px" }}>
                {bills.data.items.map((b) => (
                  <article key={b.id} className="invoice-ticket-card dom-bill">
                    <div
                      className="row-actions"
                      style={{ justifyContent: "space-between" }}
                    >
                      <div className="row-actions">
                        <RoomBadge roomNumber={b.roomNumberSnapshot} />
                        <div>
                          <strong>{b.payerNameSnapshot}</strong>
                          <small className="mono">Kỳ {b.period}</small>
                        </div>
                      </div>
                      <div className="row-actions">
                        <strong
                          className="mono"
                          style={{ color: "var(--dom-bill)", fontSize: "1rem" }}
                        >
                          {formatVnd(b.debtAmount)}
                        </strong>
                        <button
                          type="button"
                          onClick={() => setActive(b)}
                        >
                          <Icon name="wallet" size={15} />
                          <span>Chi tiết / Thu tiền</span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <Pager pagination={bills.data?.pagination} onPage={setPage} />
            </>
          )}
        </div>

        <div className="dom-pay">
          {canContribute && !apartments.loading ? (
            <ContributionForm
              apartments={apartments.data?.apartments || []}
              refresh={refresh}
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
          ) : (
            <div className="surface-card">
              <div className="row-actions" style={{ gap: "10px" }}>
                <span className="domain-icon-box dom-pay">
                  <Icon name="heart" size={18} />
                </span>
                <div>
                  <h2 style={{ margin: 0 }}>Đóng góp quỹ tự nguyện</h2>
                  <small>Đang đồng bộ danh mục căn hộ hoặc chế độ chỉ xem</small>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Contributions Ledger Stream */}
      <div className="surface-card dom-pay">
        <div className="row-actions" style={{ gap: "10px", marginBottom: "var(--space-3)" }}>
          <span className="domain-icon-box dom-pay" style={{ width: 34, height: 34 }}>
            <Icon name="history" size={17} />
          </span>
          <div>
            <h2 style={{ margin: 0 }}>Lịch sử đóng góp tự nguyện</h2>
            <small>Toàn bộ biên nhận ủng hộ đã cấp và thao tác in lại / hủy nhầm</small>
          </div>
        </div>

        {contributions.loading ? (
          <p className="muted">Đang tải lịch sử đóng góp…</p>
        ) : !contributions.data?.items.length ? (
          <div className="empty-state">Chưa có khoản đóng góp nào được ghi nhận.</div>
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Phòng / Người nộp</th>
                    <th>Đợt vận động</th>
                    <th className="num-col">Số tiền</th>
                    <th>Thời gian</th>
                    <th>Trạng thái</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {contributions.data.items.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div className="row-actions">
                          <RoomBadge roomNumber={c.roomNumberSnapshot} />
                          <span>{c.payerNameSnapshot}</span>
                        </div>
                      </td>
                      <td>{c.campaignNameSnapshot}</td>
                      <td className="num-col">{formatVnd(c.amount)}</td>
                      <td className="mono">{formatDateTime(c.contributedAt)}</td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="link"
                            onClick={async () => {
                              try {
                                setDocuments([
                                  (
                                    await api(
                                      `/api/contributions/${c.id}/receipt`,
                                    )
                                  ).receipt,
                                ]);
                              } catch (err) {
                                setError(err.message);
                              }
                            }}
                          >
                            <Icon name="printer" size={14} />
                            <span>In lại</span>
                          </button>
                          {canContribute && c.status === "VALID" && (
                            <button
                              type="button"
                              className="link"
                              onClick={() => setVoiding(c)}
                            >
                              Hủy
                            </button>
                          )}
                        </div>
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
