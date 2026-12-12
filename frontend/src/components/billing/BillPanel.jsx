import { useFinancialQuery } from "../../hooks/useFinancialQuery.js";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/useAuth.js";
import { api } from "../../services/api.js";
import {
  defaultIntentStorage,
  pendingKey,
  readIntent,
} from "../../services/billingRequests.mjs";
import {
  formatVnd,
  formatDateTime,
  formatPaymentMethod,
} from "../../utils/format.js";
import { Modal, Feedback, CollectionForm, Pager } from "./FinancialUI.jsx";
import { Icon } from "../ui/Icons.jsx";
import { RoomBadge } from "../ui/RoomBadge.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";

export function VoidDialog({ kind, id, onClose, onSaved }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <Modal title="Hủy khoản ghi nhận nhầm" busy={busy} onClose={onClose}>
      <div className="warning-box">
        Hủy ghi nhận trong sổ kế toán; thao tác này không tự hoàn tiền thực tế.
        Chứng từ cũ vẫn được lưu lại với trạng thái đã hủy.
      </div>
      <form
        className="form"
        style={{ width: "100%", margin: 0 }}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            const data = await api(`/api/${kind}/${id}/void`, {
              method: "POST",
              body: JSON.stringify({ reason }),
            });
            onSaved(data);
            onClose();
          } catch (err) {
            setError(err.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Feedback error={error} />
        <label>
          Lý do hủy
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={255}
            required
            autoFocus
          />
        </label>
        <div className="row-actions" style={{ marginTop: "var(--space-4)" }}>
          <button
            type="submit"
            className="danger"
            disabled={busy || !reason.trim()}
          >
            {busy ? "Đang xử lý…" : "Xác nhận hủy"}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={onClose}
          >
            Đóng
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function BillPanel({
  bill: initial,
  onClose,
  onChange,
  onPrint,
}) {
  const { user } = useAuth();
  const canCollect = ["ADMIN", "TREASURER"].includes(user.role);
  const canFix = ["ADMIN", "ACCOUNTANT"].includes(user.role);
  const storage = useMemo(() => defaultIntentStorage(), []);

  const [bill, setBill] = useState(initial);
  const [, setIntentVersion] = useState(0);
  const pendingIntent = readIntent(storage, pendingKey(user.id, "payment"));
  const hasPendingForBill = Boolean(
    pendingIntent && pendingIntent.payload.billId === bill.id,
  );
  const [refresh, setRefresh] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [fix, setFix] = useState(null);
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [voiding, setVoiding] = useState(null);
  const [preferences, setPreferences] = useState(null);

  const householdHistory = useFinancialQuery(
    `/api/apartments/${bill.apartmentId}/payments?pageSize=1`,
    refresh,
  );
  const nextDebt = householdHistory.data?.bills
    .filter(
      (b) =>
        b.id !== bill.id &&
        b.householdId === bill.householdId &&
        b.lifecycleStatus === "ISSUED" &&
        b.debtAmount > 0,
    )
    .sort((a, b) => a.periodCode.localeCompare(b.periodCode))[0];

  const history = useFinancialQuery(
    `/api/bills/${bill.id}/receipts?page=${page}`,
    refresh,
  );

  async function printPayment(payment) {
    try {
      const data = await api(`/api/payments/${payment.id}/receipt`);
      onPrint([data.receipt]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function fixBill(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (fix === "replace" && !preview) {
        setPreview(
          await api("/api/billing-periods/preview", {
            method: "POST",
            body: JSON.stringify({
              period: bill.period,
              replacesBillId: bill.id,
            }),
          }),
        );
        return;
      }
      const data = await api(`/api/bills/${bill.id}/${fix}`, {
        method: "POST",
        body: JSON.stringify({ reason, previewToken: preview?.previewToken }),
      });
      setBill(data.bill);
      setFix(null);
      setPreview(null);
      setPage(1);
      setRefresh((v) => v + 1);
      onChange();
    } catch (err) {
      setError(err.message);
      if (err.status === 409 || err.status === 422) setPreview(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Modal
        title={`Hóa đơn căn ${bill.roomNumberSnapshot} · Kỳ ${bill.period}`}
        busy={busy}
        onClose={onClose}
      >
        <Feedback error={error || history.error} />

        <div
          className="row-actions"
          style={{
            justifyContent: "space-between",
            marginBottom: "var(--space-3)",
          }}
        >
          <div className="row-actions">
            <RoomBadge roomNumber={bill.roomNumberSnapshot} />
            <span>
              Chủ hộ: <strong>{bill.payerNameSnapshot}</strong> ·{" "}
              <span className="mono">{bill.areaSnapshot} m²</span>
            </span>
          </div>
          <StatusBadge
            status={
              bill.lifecycleStatus === "CANCELLED" ? "CANCELLED" : bill.status
            }
          />
        </div>

        <div className="kpi-grid" style={{ marginTop: "var(--space-2)" }}>
          <div className="kpi-card">
            <span className="kpi-label">Phải thu</span>
            <span className="kpi-value">{formatVnd(bill.totalDue)}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Đã nộp</span>
            <span className="kpi-value">{formatVnd(bill.totalPaid)}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Còn nợ</span>
            <span className="kpi-value">{formatVnd(bill.debtAmount)}</span>
          </div>
        </div>

        {bill.lifecycleStatus === "CANCELLED" && (
          <p className="error">
            Hóa đơn đã hủy · Lý do: {bill.cancelReason || "Không ghi nhận"}
          </p>
        )}

        <div className="row-actions" style={{ marginBottom: "var(--space-4)" }}>
          <button
            type="button"
            onClick={async () => {
              try {
                onPrint([(await api(`/api/bills/${bill.id}/notice`)).notice]);
              } catch (err) {
                setError(err.message);
              }
            }}
          >
            <Icon name="printer" size={16} />
            <span>Giấy báo / In</span>
          </button>
          {canFix && (
            <>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setError("");
                  setFix("replace");
                  setPreview(null);
                  setReason("");
                }}
              >
                Sửa sai / Thay hóa đơn
              </button>
              {bill.lifecycleStatus === "ISSUED" && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    setError("");
                    setFix("cancel");
                    setPreview(null);
                    setReason("");
                  }}
                >
                  Hủy hóa đơn
                </button>
              )}
            </>
          )}
        </div>

        {((canCollect && bill.lifecycleStatus === "ISSUED") ||
          hasPendingForBill) && (
          <CollectionForm
            key={`${bill.id}:${bill.totalPaid}:${bill.lifecycleStatus}`}
            bill={bill}
            preferences={preferences}
            onIntentCleared={() => {
              setIntentVersion((v) => v + 1);
              onChange();
            }}
            onSaved={(data) => {
              if (!data.submittedOtherBill) setBill(data.bill);
              if (!data.submittedOtherBill) {
                setPreferences({
                  payerName: data.payment.payerNameSnapshot,
                  paymentMethod: data.payment.paymentMethod,
                });
              }
              setRefresh((v) => v + 1);
              onChange();
              onPrint([
                {
                  payment: data.payment,
                  bill: data.bill,
                  voided: data.payment?.status === "VOIDED",
                },
              ]);
            }}
          />
        )}

        {nextDebt && (
          <div style={{ margin: "var(--space-4) 0" }}>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={async () => {
                try {
                  const data = await api(`/api/bills/${nextDebt.id}/notice`);
                  setBill(data.notice.bill);
                  setPage(1);
                  setError("");
                } catch (err) {
                  setError(err.message);
                }
              }}
            >
              <Icon name="arrowRight" size={16} />
              <span>
                Mở kỳ còn nợ {nextDebt.periodCode} ·{" "}
                {formatVnd(nextDebt.debtAmount)}
              </span>
            </button>
          </div>
        )}

        <h3 style={{ marginTop: "var(--space-5)" }}>Khoản thu của hóa đơn</h3>
        {history.loading ? (
          <p className="muted">Đang tải danh sách biên lai…</p>
        ) : history.data?.items.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Biên lai</th>
                  <th className="num-col">Số tiền</th>
                  <th>Hình thức / Ngày</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.data.items.map((p) => (
                  <tr key={p.id}>
                    <td className="mono">{p.receiptNumber}</td>
                    <td className="num-col">{formatVnd(p.amount)}</td>
                    <td>
                      {formatPaymentMethod(p.paymentMethod)}
                      <small className="mono">{formatDateTime(p.paidAt)}</small>
                    </td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="link"
                          onClick={() => printPayment(p)}
                        >
                          In lại
                        </button>
                        {canCollect && p.status === "VALID" && (
                          <button
                            type="button"
                            className="link"
                            onClick={() => setVoiding(p)}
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
        ) : (
          <p className="muted">Chưa có khoản thu cho hóa đơn này.</p>
        )}
        <Pager pagination={history.data?.pagination} onPage={setPage} />
      </Modal>

      {fix && (
        <Modal
          title={fix === "replace" ? "Thay hóa đơn sai" : "Hủy hóa đơn"}
          busy={busy}
          onClose={() => {
            setFix(null);
            setPreview(null);
          }}
        >
          <form
            className="form"
            style={{ width: "100%", margin: 0 }}
            onSubmit={fixBill}
          >
            <Feedback error={error} />
            <div className="warning-box">
              Chỉ được thực hiện khi không còn khoản thu hợp lệ. Bản cũ được lưu
              trong lịch sử kiểm toán.
            </div>
            <label>
              Lý do
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={255}
                required
                autoFocus
              />
            </label>
            {preview && preview.blocked?.length > 0 && (
              <div className="warning-box">
                <p style={{ marginBottom: "var(--space-2)" }}>
                  <strong>Không thể phát hành bản thay thế:</strong>
                </p>
                {preview.blocked.map((b) => {
                  const activeCount =
                    b.activeMemberCount ?? b.activeResidentCount;
                  return (
                    <div key={b.apartmentId} className="row-actions">
                      <RoomBadge roomNumber={b.roomNumber} />
                      <span>
                        {b.reason}
                        {activeCount != null
                          ? ` (${activeCount} nhân khẩu đang cư trú)`
                          : ""}
                      </span>
                      <Link
                        to={`/residents?apartmentId=${b.apartmentId}&room=${encodeURIComponent(b.roomNumber)}`}
                        onClick={onClose}
                      >
                        Cập nhật Chủ hộ
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
            {preview &&
              !preview.blocked?.length &&
              preview.eligible.length === 0 && (
                <div className="warning-box">
                  {preview.skipped?.[0]?.reason ||
                    "Căn hộ hiện không đủ điều kiện phát hành bản thay thế."}
                </div>
              )}
            {preview && preview.eligible.length > 0 && (
              <div className="confirm-box">
                Bản thay thế cho căn{" "}
                <RoomBadge roomNumber={preview.eligible[0]?.roomNumber} />, diện
                tích <span className="mono">{preview.eligible[0]?.area} m²</span>
                , tổng{" "}
                <strong className="mono">
                  {formatVnd(preview.totals.totalDue)}
                </strong>
                . Xác nhận phát hành bản này?
              </div>
            )}
            <div className="row-actions" style={{ marginTop: "var(--space-4)" }}>
              <button
                type="submit"
                className={fix === "cancel" ? "danger" : undefined}
                disabled={
                  busy ||
                  !reason.trim() ||
                  (fix === "replace" &&
                    Boolean(preview) &&
                    preview.eligible.length === 0)
                }
              >
                {fix === "replace" && !preview
                  ? "Xem trước bản thay thế"
                  : "Xác nhận"}
              </button>
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setFix(null);
                  setPreview(null);
                }}
              >
                Đóng
              </button>
            </div>
          </form>
        </Modal>
      )}

      {voiding && (
        <VoidDialog
          kind="payments"
          id={voiding.id}
          onClose={() => setVoiding(null)}
          onSaved={(data) => {
            setBill(data.bill);
            setRefresh((v) => v + 1);
            onChange();
          }}
        />
      )}
    </>
  );
}
