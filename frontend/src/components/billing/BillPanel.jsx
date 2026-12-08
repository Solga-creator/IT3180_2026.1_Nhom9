import { useFinancialQuery } from "../../hooks/useFinancialQuery.js";
import { useState } from "react";
import { useAuth } from "../../contexts/useAuth.js";
import { api } from "../../services/api.js";
import {
  formatVnd,
  formatDateTime,
  formatPaymentMethod,
} from "../../utils/format.js";
import { Modal, Feedback, CollectionForm, Pager } from "./FinancialUI.jsx";
export function VoidDialog({ kind, id, onClose, onSaved }) {
  const [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Modal title="Hủy khoản ghi nhận nhầm" busy={busy} onClose={onClose}>
      <p>
        Hủy ghi nhận trong sổ; thao tác này không tự hoàn tiền thực tế. Chứng từ
        cũ vẫn được giữ.
      </p>
      <form
        className="form"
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
          Lý do
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={255}
            required
            autoFocus
          />
        </label>
        <button disabled={busy || !reason.trim()}>Xác nhận hủy</button>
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
  const { user } = useAuth(),
    canCollect = ["ADMIN", "TREASURER"].includes(user.role),
    canFix = ["ADMIN", "ACCOUNTANT"].includes(user.role);
  const [bill, setBill] = useState(initial),
    [refresh, setRefresh] = useState(0),
    [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [fix, setFix] = useState(null),
    [reason, setReason] = useState(""),
    [preview, setPreview] = useState(null),
    [busy, setBusy] = useState(false),
    [voiding, setVoiding] = useState(null);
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
      setRefresh((v) => v + 1);
      onChange();
    } catch (err) {
      setError(err.message);
      if (err.status === 409) setPreview(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Modal
        title={`Căn ${bill.roomNumberSnapshot} · Kỳ ${bill.period}`}
        busy={busy}
        onClose={onClose}
      >
        <Feedback error={error || history.error} />
        <p>
          Chủ hộ lúc phát hành: <strong>{bill.payerNameSnapshot}</strong> ·{" "}
          {bill.areaSnapshot} m²
        </p>
        <p>
          Phải thu {formatVnd(bill.totalDue)} · Đã nộp{" "}
          {formatVnd(bill.totalPaid)} · Còn nợ{" "}
          <strong>{formatVnd(bill.debtAmount)}</strong>
        </p>
        {bill.lifecycleStatus === "CANCELLED" && (
          <p className="error">HÓA ĐƠN ĐÃ HỦY · {bill.cancelReason}</p>
        )}
        <div className="row-actions">
          <button
            onClick={async () => {
              try {
                onPrint([(await api(`/api/bills/${bill.id}/notice`)).notice]);
              } catch (err) {
                setError(err.message);
              }
            }}
          >
            Giấy báo / In
          </button>
          {canFix && (
            <>
              <button
                className="secondary"
                onClick={() => {
                  setFix("replace");
                  setPreview(null);
                }}
              >
                Sửa sai / Thay hóa đơn
              </button>
              {bill.lifecycleStatus === "ISSUED" && (
                <button className="danger" onClick={() => setFix("cancel")}>
                  Hủy hóa đơn
                </button>
              )}
            </>
          )}
        </div>
        {canCollect && bill.lifecycleStatus === "ISSUED" && (
          <CollectionForm
            key={`${bill.id}:${bill.totalPaid}:${bill.lifecycleStatus}`}
            bill={bill}
            preferences={preferences}
            onSaved={(data) => {
              setPreferences({
                payerName: data.payment.payerNameSnapshot,
                paymentMethod: data.payment.paymentMethod,
              });
              setBill(data.bill);
              setRefresh((v) => v + 1);
              onChange();
              onPrint([
                { payment: data.payment, bill: data.bill, voided: false },
              ]);
            }}
          />
        )}
        {nextDebt && (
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
            Mở kỳ còn nợ {nextDebt.periodCode} ·{" "}
            {formatVnd(nextDebt.debtAmount)}
          </button>
        )}
        <h3>Khoản thu của hóa đơn</h3>
        {history.loading ? (
          <p>Đang tải…</p>
        ) : history.data?.items.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Biên lai</th>
                  <th>Số tiền</th>
                  <th>Hình thức / Ngày</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.data.items.map((p) => (
                  <tr key={p.id}>
                    <td>{p.receiptNumber}</td>
                    <td>{formatVnd(p.amount)}</td>
                    <td>
                      {formatPaymentMethod(p.paymentMethod)}
                      <small>{formatDateTime(p.paidAt)}</small>
                    </td>
                    <td>{p.status === "VOIDED" ? "ĐÃ HỦY" : "Hợp lệ"}</td>
                    <td>
                      <button className="link" onClick={() => printPayment(p)}>
                        In lại
                      </button>
                      {canCollect && p.status === "VALID" && (
                        <button className="link" onClick={() => setVoiding(p)}>
                          Hủy
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>Chưa có khoản thu.</p>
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
          <form className="form" onSubmit={fixBill}>
            <Feedback error={error} />
            <p>
              Chỉ được thực hiện khi không còn khoản thu hợp lệ. Bản cũ được giữ
              trong lịch sử.
            </p>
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
            {preview && (
              <p>
                Bản thay thế: {preview.eligible[0]?.roomNumber}, diện tích{" "}
                {preview.eligible[0]?.area} m², tổng{" "}
                <strong>{formatVnd(preview.totals.totalDue)}</strong>. Xác nhận
                phát hành bản này?
              </p>
            )}
            <button disabled={busy || !reason.trim()}>
              {fix === "replace" && !preview
                ? "Xem trước bản thay thế"
                : "Xác nhận"}
            </button>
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
