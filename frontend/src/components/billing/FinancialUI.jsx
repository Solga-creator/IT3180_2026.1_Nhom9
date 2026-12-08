import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../../services/api.js";
import {
  formatVnd,
  formatDateTime,
  formatPaymentMethod,
} from "../../utils/format.js";
import {
  readIntent,
  pendingKey,
  createIntent,
  integerAmount,
  paymentAllocation,
} from "../../services/billingRequests.mjs";
import { useAuth } from "../../contexts/useAuth.js";

export function Feedback({ error, message }) {
  return (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="ok" role="status">
          {message}
        </p>
      )}
    </>
  );
}
export function Pager({ pagination, onPage }) {
  if (!pagination || pagination.totalPages < 2) return null;
  return (
    <div className="row-actions no-print">
      <button
        type="button"
        disabled={pagination.page <= 1}
        onClick={() => onPage(pagination.page - 1)}
      >
        Trước
      </button>
      <span>
        Trang {pagination.page}/{pagination.totalPages} ·{" "}
        {pagination.totalItems} bản ghi
      </span>
      <button
        type="button"
        disabled={pagination.page >= pagination.totalPages}
        onClick={() => onPage(pagination.page + 1)}
      >
        Sau
      </button>
    </div>
  );
}
export function Modal({ title, onClose, busy = false, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const d = ref.current;
    d.showModal();
    d.querySelector(
      "input:enabled:not([type='hidden']), textarea:enabled, select:enabled",
    )?.focus();
    return () => {
      d.close();
    };
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="financial-modal"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="modal-heading no-print">
        <h2>{title}</h2>
        <button
          type="button"
          className="secondary"
          onClick={onClose}
          disabled={busy}
          aria-label="Đóng hộp thoại"
        >
          Đóng
        </button>
      </div>
      {children}
    </dialog>,
    document.body,
  );
}
export function DocumentView({ document: doc }) {
  const pay = doc.payment,
    contribution = doc.contribution,
    bill = doc.bill,
    record = pay || contribution || bill,
    voided =
      doc.voided ||
      doc.cancelled ||
      record?.status === "VOIDED" ||
      bill?.lifecycleStatus === "CANCELLED";
  return (
    <article className="printable-doc">
      <h2>
        {pay
          ? "BIÊN LAI THU PHÍ"
          : contribution
            ? "BIÊN NHẬN ĐÓNG GÓP"
            : "GIẤY BÁO PHÍ"}
      </h2>
      {voided && <p className="void-stamp">ĐÃ HỦY</p>}
      <p>
        <strong>
          {record?.receiptNumber || (bill && `TB-${bill.period}-${bill.id}`)}
        </strong>
      </p>
      <div className="doc-meta">
        <div>
          Căn hộ: <strong>{record?.roomNumberSnapshot}</strong>
        </div>
        <div>
          {pay || contribution ? "Người nộp" : "Chủ hộ"}:{" "}
          <strong>{record?.payerNameSnapshot}</strong>
        </div>
        {bill && (
          <div>
            Kỳ: <strong>{bill.period}</strong>
          </div>
        )}
        {contribution && (
          <div>
            Đợt: {contribution.campaignNameSnapshot} ·{" "}
            {contribution.fundCodeSnapshot}
          </div>
        )}
      </div>
      {bill && !pay && (
        <table>
          <thead>
            <tr>
              <th>Khoản phí</th>
              <th>Diện tích</th>
              <th>Đơn giá</th>
              <th>Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Dịch vụ</td>
              <td>{bill.areaSnapshot} m²</td>
              <td>{formatVnd(bill.serviceUnitPrice)}</td>
              <td>{formatVnd(bill.serviceFee)}</td>
            </tr>
            <tr>
              <td>Quản lý</td>
              <td>{bill.areaSnapshot} m²</td>
              <td>{formatVnd(bill.managementUnitPrice)}</td>
              <td>{formatVnd(bill.managementFee)}</td>
            </tr>
          </tbody>
        </table>
      )}
      <p className="doc-total">
        {pay || contribution ? "Số tiền đã ghi nhận" : "Tổng phải thu"}:{" "}
        <strong>{formatVnd(record?.amount ?? bill?.totalDue)}</strong>
      </p>
      {pay && (
        <p>
          Dịch vụ: {formatVnd(pay.servicePaidAmount)} · Quản lý:{" "}
          {formatVnd(pay.managementPaidAmount)}
        </p>
      )}
      {(pay || contribution) && (
        <p>
          {formatPaymentMethod(record.paymentMethod)} ·{" "}
          {formatDateTime(pay?.paidAt || contribution?.contributedAt)}
        </p>
      )}
      {bill && (
        <p>
          Đã nộp: {formatVnd(bill.totalPaid)} · Còn nợ:{" "}
          {formatVnd(bill.debtAmount)}
        </p>
      )}
      {!pay && !contribution && doc.priorPeriodsDebt !== undefined && (
        <p>
          Nợ các kỳ trước tại lúc tra cứu: {formatVnd(doc.priorPeriodsDebt)} ·
          Tổng nợ: {formatVnd(doc.totalAccumulatedDebt)}
        </p>
      )}
      {voided && <p>Lý do: {record?.voidReason || bill?.cancelReason}</p>}
    </article>
  );
}
export function PrintDialog({ documents, onClose }) {
  return (
    <Modal title="Chứng từ" onClose={onClose}>
      {documents.map((doc, i) => (
        <DocumentView key={i} document={doc} />
      ))}
      <button type="button" className="no-print" onClick={() => window.print()}>
        In / Lưu PDF
      </button>
    </Modal>
  );
}
export function Totals({ totals }) {
  return (
    <div className="kpi-grid">
      <div className="kpi-card">
        Phải thu<strong>{formatVnd(totals?.totalDue)}</strong>
      </div>
      <div className="kpi-card">
        Đã thu<strong>{formatVnd(totals?.totalPaid)}</strong>
      </div>
      <div className="kpi-card">
        Nợ kỳ này
        <strong>
          {formatVnd(totals?.currentPeriodDebt ?? totals?.debtAmount)}
        </strong>
      </div>
      {totals?.priorPeriodsDebt !== undefined && (
        <div className="kpi-card">
          Nợ kỳ trước<strong>{formatVnd(totals.priorPeriodsDebt)}</strong>
          <small>Tổng nợ: {formatVnd(totals.totalAccumulatedDebt)}</small>
        </div>
      )}
    </div>
  );
}

export function CollectionForm({ bill, onSaved, preferences }) {
  const { user } = useAuth(),
    storageKey = pendingKey(user.id, "payment");
  const [intent, setIntent] = useState(() =>
      readIntent(sessionStorage, storageKey),
    ),
    [amount, setAmount] = useState(
      String(intent?.payload.amount ?? bill.debtAmount),
    ),
    [payer, setPayer] = useState(
      intent?.payload.payerName ??
        preferences?.payerName ??
        bill.payerNameSnapshot,
    ),
    [method, setMethod] = useState(
      intent?.payload.paymentMethod ?? preferences?.paymentMethod ?? "CASH",
    ),
    [note, setNote] = useState(intent?.payload.note ?? ""),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const pendingOtherBill = intent && intent.payload.billId !== bill.id;
  let allocation = { service: 0, management: 0 };
  try {
    allocation = paymentAllocation(
      bill,
      integerAmount(intent?.payload.amount ?? amount),
    );
  } catch {
    /* Validation is displayed on submit. */
  }
  const locked = busy || Boolean(intent);
  async function submit() {
    setError("");
    setBusy(true);
    let next = intent;
    try {
      if (!next)
        next = createIntent({
          billId: bill.id,
          amount: integerAmount(amount),
          payerName: payer.trim(),
          paymentMethod: method,
          note: note.trim(),
        });
      sessionStorage.setItem(storageKey, JSON.stringify(next));
      setIntent(next);
      const data = await api("/api/payments", {
        method: "POST",
        body: JSON.stringify(next.payload),
      });
      sessionStorage.removeItem(storageKey);
      setIntent(null);
      setConfirm(false);
      setAmount(String(data.bill.debtAmount));
      await onSaved(data);
    } catch (err) {
      setError(err.message);
      if (err.status >= 400 && err.status < 500) {
        sessionStorage.removeItem(storageKey);
        setIntent(null);
        setConfirm(false);
      }
    } finally {
      setBusy(false);
    }
  }
  if (pendingOtherBill)
    return (
      <div className="confirm-box">
        <Feedback error={error} />
        <p>
          Còn yêu cầu thu {formatVnd(intent.payload.amount)} cho hóa đơn #
          {intent.payload.billId} đang chờ kết quả. Hoàn tất yêu cầu đó trước
          khi thu hóa đơn này.
        </p>
        <button type="button" disabled={busy} onClick={submit}>
          Xác minh lại yêu cầu đang chờ
        </button>
      </div>
    );
  return (
    <form
      className="form financial-form"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          integerAmount(amount);
          setError("");
          setConfirm(true);
        } catch (err) {
          setError(err.message);
        }
      }}
    >
      <h3>
        Thu phí · Căn {bill.roomNumberSnapshot} · {bill.period}
      </h3>
      <Feedback error={error} />
      {intent && (
        <p role="status">
          Có yêu cầu thu đang chờ xác định kết quả cho hóa đơn #
          {intent.payload.billId}, số tiền {formatVnd(intent.payload.amount)}.
          Thử lại sẽ dùng đúng mã cũ.
        </p>
      )}
      <fieldset disabled={locked}>
        <label>
          Số tiền (đ)
          <input
            type="number"
            min="1"
            step="1"
            max={bill.debtAmount}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setConfirm(false);
            }}
            required
          />
        </label>
        <label>
          Người nộp
          <input
            value={payer}
            onChange={(e) => {
              setPayer(e.target.value);
              setConfirm(false);
            }}
            minLength={2}
            maxLength={120}
            required
          />
        </label>
        <label>
          Hình thức
          <select
            value={method}
            onChange={(e) => {
              setMethod(e.target.value);
              setConfirm(false);
            }}
          >
            <option value="CASH">Tiền mặt</option>
            <option value="BANK_TRANSFER">Chuyển khoản</option>
          </select>
        </label>
        <label>
          Ghi chú
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={255}
          />
        </label>
      </fieldset>
      <p>
        Dịch vụ {formatVnd(allocation.service)} · Quản lý{" "}
        {formatVnd(allocation.management)}
      </p>
      {intent ? (
        <button type="button" disabled={busy} onClick={submit}>
          {busy ? "Đang xác minh…" : "Thử lại đúng yêu cầu đang chờ"}
        </button>
      ) : confirm ? (
        <div className="confirm-box">
          <p>
            Xác nhận thu <strong>{formatVnd(amount)}</strong> cho căn{" "}
            <strong>{bill.roomNumberSnapshot}</strong>, kỳ{" "}
            <strong>{bill.period}</strong> bằng {formatPaymentMethod(method)}?
          </p>
          <button type="button" disabled={busy} onClick={submit}>
            Xác nhận thu
          </button>
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            Sửa lại
          </button>
        </div>
      ) : (
        <button
          disabled={
            busy || bill.debtAmount <= 0 || bill.lifecycleStatus !== "ISSUED"
          }
        >
          Kiểm tra & thu tiền
        </button>
      )}
    </form>
  );
}
