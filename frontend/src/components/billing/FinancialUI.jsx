import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../../services/api.js";
import {
  formatVnd,
  formatDateTime,
  formatPaymentMethod,
  formatFundName,
} from "../../utils/format.js";
import {
  defaultIntentStorage,
  readIntent,
  saveIntent,
  clearIntent,
  shouldClearPendingIntent,
  pendingKey,
  createIntent,
  integerAmount,
  paymentAllocation,
} from "../../services/billingRequests.mjs";
import { useAuth } from "../../contexts/useAuth.js";
import { Icon } from "../ui/Icons.jsx";
import { RoomBadge } from "../ui/RoomBadge.jsx";
import { StatusBadge } from "../ui/StatusBadge.jsx";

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
    <div className="row-actions no-print" style={{ marginTop: "var(--space-4)" }}>
      <button
        type="button"
        className="secondary"
        disabled={pagination.page <= 1}
        onClick={() => onPage(pagination.page - 1)}
      >
        Trước
      </button>
      <span className="muted mono" style={{ fontSize: "0.86rem" }}>
        Trang {pagination.page}/{pagination.totalPages} ·{" "}
        {pagination.totalItems} bản ghi
      </span>
      <button
        type="button"
        className="secondary"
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
          <Icon name="close" size={16} />
          <span>Đóng</span>
        </button>
      </div>
      {children}
    </dialog>,
    document.body,
  );
}

export function DocumentView({ document: doc }) {
  const pay = doc.payment;
  const contribution = doc.contribution;
  const bill = doc.bill;
  const record = pay || contribution || bill;
  const voided =
    doc.voided ||
    doc.cancelled ||
    record?.status === "VOIDED" ||
    bill?.lifecycleStatus === "CANCELLED";
  const voucherCode =
    record?.receiptNumber || (bill ? `TB-${bill.period}-${bill.id}` : "—");
  const docTitle = pay
    ? "Biên lai thu phí bắt buộc"
    : contribution
      ? "Biên nhận đóng góp tự nguyện"
      : "Giấy báo phí dịch vụ & quản lý";

  return (
    <article className="printable-doc" style={{ marginBottom: "var(--space-4)" }}>
      <header className="doc-header">
        <p className="muted" style={{ marginBottom: "var(--space-1)", fontSize: "0.85rem" }}>
          Ban Quản trị Chung cư BlueMoon
        </p>
        <h2 style={{ marginBottom: "var(--space-1)" }}>{docTitle}</h2>
        <div
          className="row-actions"
          style={{ justifyContent: "center", marginTop: "var(--space-2)" }}
        >
          <span className="mono" style={{ fontSize: "0.9rem" }}>
            Mã chứng từ: {voucherCode}
          </span>
          {voided ? (
            <StatusBadge status="VOIDED" label="Đã hủy" />
          ) : (
            <StatusBadge status="VALID" label="Hợp lệ" />
          )}
        </div>
      </header>

      {voided && <p className="void-stamp">Đã hủy chứng từ</p>}

      <div className="doc-meta">
        <div>
          <span className="muted">Căn hộ: </span>
          <RoomBadge roomNumber={record?.roomNumberSnapshot} />
        </div>
        <div>
          <span className="muted">
            {pay || contribution ? "Người nộp: " : "Chủ hộ: "}
          </span>
          <strong>{record?.payerNameSnapshot || "—"}</strong>
        </div>
        {bill && (
          <div>
            <span className="muted">Kỳ thu: </span>
            <strong className="mono">{bill.period}</strong>
            {Number(bill.revision || 1) > 1 && (
              <span className="mono muted"> (Bản v{bill.revision})</span>
            )}
          </div>
        )}
        {contribution && (
          <div>
            <span className="muted">Đợt vận động: </span>
            <strong>{contribution.campaignNameSnapshot}</strong>{" "}
            <span className="muted">
              ({formatFundName(contribution.fundCodeSnapshot)})
            </span>
          </div>
        )}
        {(pay || contribution) && (
          <div>
            <span className="muted">Hình thức: </span>
            <strong>{formatPaymentMethod(record.paymentMethod)}</strong>
          </div>
        )}
        {(pay || contribution) && (
          <div>
            <span className="muted">Thời gian ghi nhận: </span>
            <span className="mono">
              {formatDateTime(pay?.paidAt || contribution?.contributedAt)}
            </span>
          </div>
        )}
        {record?.note && (
          <div>
            <span className="muted">Ghi chú: </span>
            <span>{record.note}</span>
          </div>
        )}
        {doc?.generatedAt && (
          <div>
            <span className="muted">Thời điểm in/xuất: </span>
            <span className="mono">{formatDateTime(doc.generatedAt)}</span>
          </div>
        )}
      </div>

      {bill && !pay && (
        <div className="table-scroll" style={{ marginBottom: "var(--space-4)" }}>
          <table>
            <thead>
              <tr>
                <th>Khoản phí</th>
                <th className="num-col">Diện tích</th>
                <th className="num-col">Đơn giá</th>
                <th className="num-col">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Phí dịch vụ</td>
                <td className="num-col">{bill.areaSnapshot} m²</td>
                <td className="num-col">{formatVnd(bill.serviceUnitPrice)}</td>
                <td className="num-col">{formatVnd(bill.serviceFee)}</td>
              </tr>
              <tr>
                <td>Phí quản lý</td>
                <td className="num-col">{bill.areaSnapshot} m²</td>
                <td className="num-col">
                  {formatVnd(bill.managementUnitPrice)}
                </td>
                <td className="num-col">{formatVnd(bill.managementFee)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <p className="doc-total">
        {pay || contribution ? "Số tiền đã ghi nhận" : "Tổng phải thu"}:{" "}
        <span>{formatVnd(record?.amount ?? bill?.totalDue)}</span>
      </p>

      {pay && (
        <p className="muted mono" style={{ fontSize: "0.88rem" }}>
          Phân bổ dịch vụ: {formatVnd(pay.servicePaidAmount)} · Quản lý:{" "}
          {formatVnd(pay.managementPaidAmount)}
        </p>
      )}

      {bill && (
        <p className="muted mono" style={{ fontSize: "0.88rem" }}>
          Đã nộp: {formatVnd(bill.totalPaid)} · Còn nợ:{" "}
          {formatVnd(bill.debtAmount)}
        </p>
      )}

      {!pay && !contribution && doc.priorPeriodsDebt !== undefined && (
        <p className="muted mono" style={{ fontSize: "0.88rem" }}>
          Nợ các kỳ trước tại thời điểm tra cứu:{" "}
          {formatVnd(doc.priorPeriodsDebt)} · Tổng nợ lũy kế:{" "}
          {formatVnd(doc.totalAccumulatedDebt)}
        </p>
      )}

      {voided && (
        <p className="error" style={{ marginTop: "var(--space-3)", marginBottom: 0 }}>
          Lý do hủy: {record?.voidReason || bill?.cancelReason || "Không ghi nhận"}
        </p>
      )}
    </article>
  );
}

export function PrintDialog({ documents, onClose }) {
  return (
    <Modal title="Chứng từ" onClose={onClose}>
      {documents.map((doc, i) => (
        <DocumentView key={i} document={doc} />
      ))}
      <div className="row-actions no-print" style={{ marginTop: "var(--space-4)" }}>
        <button type="button" onClick={() => window.print()}>
          <Icon name="printer" size={16} />
          <span>In / Lưu PDF</span>
        </button>
      </div>
    </Modal>
  );
}

export function Totals({ totals }) {
  return (
    <div className="kpi-grid">
      <div className="kpi-card">
        <span className="kpi-label">Phải thu</span>
        <span className="kpi-value">{formatVnd(totals?.totalDue)}</span>
      </div>
      <div className="kpi-card">
        <span className="kpi-label">Đã thu</span>
        <span className="kpi-value">{formatVnd(totals?.totalPaid)}</span>
      </div>
      <div className="kpi-card featured">
        <span className="kpi-label">Nợ kỳ này</span>
        <span className="kpi-value">
          {formatVnd(totals?.currentPeriodDebt ?? totals?.debtAmount)}
        </span>
      </div>
      {totals?.priorPeriodsDebt !== undefined && (
        <div className="kpi-card">
          <span className="kpi-label">Nợ kỳ trước</span>
          <span className="kpi-value">{formatVnd(totals.priorPeriodsDebt)}</span>
          <small className="mono">
            Tổng nợ: {formatVnd(totals.totalAccumulatedDebt)}
          </small>
        </div>
      )}
    </div>
  );
}

export function CollectionForm({
  bill,
  onSaved,
  onIntentCleared,
  preferences,
}) {
  const { user, logout } = useAuth();
  const storage = useMemo(() => defaultIntentStorage(), []);
  const storageKey = pendingKey(user.id, "payment");

  const [intent, setIntent] = useState(() => readIntent(storage, storageKey));
  const matchingIntent =
    intent?.payload.billId === bill.id ? intent : null;
  const [amount, setAmount] = useState(
    String(matchingIntent?.payload.amount ?? bill.debtAmount),
  );
  const [payer, setPayer] = useState(
    matchingIntent?.payload.payerName ??
      preferences?.payerName ??
      bill.payerNameSnapshot,
  );
  const [method, setMethod] = useState(
    matchingIntent?.payload.paymentMethod ??
      preferences?.paymentMethod ??
      "CASH",
  );
  const [note, setNote] = useState(matchingIntent?.payload.note ?? "");
  const [confirm, setConfirm] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pendingOtherBill = intent && intent.payload.billId !== bill.id;
  let allocation = { service: 0, management: 0 };
  try {
    allocation = paymentAllocation(
      bill,
      integerAmount(matchingIntent?.payload.amount ?? amount),
    );
  } catch {
    /* Validation is displayed on submit. */
  }
  const locked = busy || Boolean(intent);

  function discardPendingIntent() {
    clearIntent(storage, storageKey);
    setIntent(null);
    setAmount(String(bill.debtAmount));
    setPayer(preferences?.payerName ?? bill.payerNameSnapshot);
    setMethod(preferences?.paymentMethod ?? "CASH");
    setNote("");
    setConfirm(false);
    setConfirmDiscard(false);
    setSessionExpired(false);
    setError("");
    onIntentCleared?.();
  }

  async function submit() {
    setError("");
    setSessionExpired(false);
    setConfirmDiscard(false);
    setBusy(true);
    let next = intent;
    try {
      if (!next) {
        next = createIntent({
          billId: bill.id,
          amount: integerAmount(amount),
          payerName: payer.trim(),
          paymentMethod: method,
          note: note.trim(),
        });
      }
      if (!saveIntent(storage, storageKey, next)) {
        setError(
          "Trình duyệt không thể lưu mã chống ghi trùng vào bộ nhớ cục bộ. Vui lòng bật lưu trữ trình duyệt hoặc giải phóng dung lượng rồi thử lại.",
        );
        return;
      }
      setIntent(next);
      const data = await api("/api/payments", {
        method: "POST",
        body: JSON.stringify(next.payload),
        suppressUnauthorizedHandler: true,
      });
      const submittedOtherBill = next.payload.billId !== bill.id;
      clearIntent(storage, storageKey);
      setIntent(null);
      setConfirm(false);
      setConfirmDiscard(false);
      if (!submittedOtherBill) {
        setAmount(String(data.bill.debtAmount));
      }
      await onSaved({ ...data, submittedOtherBill });
    } catch (err) {
      if (shouldClearPendingIntent(err.status)) {
        clearIntent(storage, storageKey);
        setIntent(null);
        setConfirm(false);
        setError(err.message);
        onIntentCleared?.();
      } else if (err.status === 401) {
        setSessionExpired(true);
        setError(
          "Phiên đăng nhập đã hết hạn. Mã yêu cầu thu tiền đang chờ đã được giữ nguyên an toàn để bạn đăng nhập lại và thử lại mà không bị ghi nhận trùng.",
        );
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  }

  function renderPendingActions(primaryLabel) {
    return (
      <div style={{ display: "grid", gap: "var(--space-3)" }}>
        <div className="row-actions">
          <button type="button" disabled={busy} onClick={submit}>
            {busy ? "Đang xác minh…" : primaryLabel}
          </button>
          {sessionExpired && (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => logout()}
            >
              Đăng nhập lại
            </button>
          )}
          {!sessionExpired && !confirmDiscard && (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setConfirmDiscard(true)}
            >
              Hủy yêu cầu treo (sau khi đã đối soát lịch sử)
            </button>
          )}
        </div>
        {!sessionExpired && confirmDiscard && (
          <div className="warning-box" style={{ marginBottom: 0 }}>
            <p style={{ marginBottom: "var(--space-2)" }}>
              Chỉ hủy yêu cầu treo sau khi bạn đã kiểm tra lịch sử thu và chắc
              chắn giao dịch trước chưa được ghi nhận hoặc hóa đơn đã bị hủy.
            </p>
            <div className="row-actions">
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={discardPendingIntent}
              >
                Xác nhận hủy yêu cầu treo
              </button>
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setConfirmDiscard(false)}
              >
                Giữ lại để thử lại
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (pendingOtherBill) {
    return (
      <div className="warning-box" style={{ marginTop: "var(--space-4)" }}>
        <Feedback error={error} />
        <p>
          Còn yêu cầu thu{" "}
          <strong className="mono">{formatVnd(intent.payload.amount)}</strong>{" "}
          cho hóa đơn <strong className="mono">#{intent.payload.billId}</strong>{" "}
          đang chờ xác định kết quả. Hoàn tất yêu cầu đó trước khi thu hóa đơn
          này.
        </p>
        {renderPendingActions("Xác minh lại yêu cầu đang chờ")}
      </div>
    );
  }

  return (
    <form
      className="surface-card financial-form"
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
      <div
        className="row-actions"
        style={{ justifyContent: "space-between", marginBottom: "var(--space-3)" }}
      >
        <h3 style={{ margin: 0 }}>Ghi nhận thu phí</h3>
        <div className="row-actions">
          <RoomBadge roomNumber={bill.roomNumberSnapshot} />
          <span className="mono muted" style={{ fontSize: "0.86rem" }}>
            {bill.period}
          </span>
        </div>
      </div>

      <Feedback error={error} />

      {intent && (
        <div className="warning-box" role="status">
          Có yêu cầu thu đang chờ xác định kết quả cho hóa đơn{" "}
          <strong className="mono">#{intent.payload.billId}</strong>, số tiền{" "}
          <strong className="mono">{formatVnd(intent.payload.amount)}</strong>.
          Thử lại sẽ dùng đúng mã cũ để tránh ghi nhận trùng.
        </div>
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

      <p className="muted mono" style={{ fontSize: "0.86rem", marginTop: "var(--space-3)" }}>
        Phân bổ dự kiến: Dịch vụ {formatVnd(allocation.service)} · Quản lý{" "}
        {formatVnd(allocation.management)}
      </p>

      {intent ? (
        renderPendingActions("Thử lại đúng yêu cầu đang chờ")
      ) : confirm ? (
        <div className="confirm-box" style={{ marginBottom: 0 }}>
          <p>
            Xác nhận thu <strong className="mono">{formatVnd(amount)}</strong>{" "}
            cho căn <strong>{bill.roomNumberSnapshot}</strong>, kỳ{" "}
            <strong className="mono">{bill.period}</strong> bằng{" "}
            {formatPaymentMethod(method)}?
          </p>
          <div className="row-actions">
            <button type="button" disabled={busy} onClick={submit}>
              Xác nhận thu
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Sửa lại
            </button>
          </div>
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
