import { useState } from "react";
import { useAuth } from "../../contexts/useAuth.js";
import { api } from "../../services/api.js";
import {
  formatVnd,
  formatPaymentMethod,
  todayIsoDate,
} from "../../utils/format.js";
import {
  pendingKey,
  readIntent,
  createIntent,
  integerAmount,
} from "../../services/billingRequests.mjs";
import { Feedback } from "./FinancialUI.jsx";
export default function ContributionForm({ campaigns, apartments, onSaved }) {
  const { user } = useAuth(),
    storageKey = pendingKey(user.id, "contribution"),
    saved = readIntent(sessionStorage, storageKey);
  const [intent, setIntent] = useState(saved),
    [campaignId, setCampaignId] = useState(
      String(saved?.payload.campaignId || ""),
    ),
    [apartmentId, setApartmentId] = useState(
      String(saved?.payload.apartmentId || ""),
    ),
    [amount, setAmount] = useState(String(saved?.payload.amount || "")),
    [payer, setPayer] = useState(saved?.payload.payerName || ""),
    [method, setMethod] = useState(saved?.payload.paymentMethod || "CASH"),
    [note, setNote] = useState(saved?.payload.note || ""),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const eligible = campaigns.filter(
      (c) =>
        c.status === "OPEN" &&
        c.startDate <= todayIsoDate() &&
        c.endDate >= todayIsoDate(),
    ),
    selected = campaigns.find((c) => String(c.id) === campaignId),
    apt = apartments.find((a) => String(a.id) === apartmentId);
  async function submit() {
    setBusy(true);
    setError("");
    let next = intent;
    try {
      if (!next)
        next = createIntent({
          campaignId: Number(campaignId),
          apartmentId: Number(apartmentId),
          amount: integerAmount(amount),
          paymentMethod: method,
          payerName: payer.trim(),
          note: note.trim(),
        });
      sessionStorage.setItem(storageKey, JSON.stringify(next));
      setIntent(next);
      const data = await api("/api/contributions", {
        method: "POST",
        body: JSON.stringify(next.payload),
      });
      sessionStorage.removeItem(storageKey);
      setIntent(null);
      setConfirm(false);
      setAmount("");
      onSaved(data);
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
      <h2>Ghi nhận đóng góp</h2>
      <Feedback error={error} />
      {intent && (
        <p role="status">
          Yêu cầu {formatVnd(intent.payload.amount)} đang chờ xác định kết quả.
          Thử lại sẽ giữ nguyên mã yêu cầu.
        </p>
      )}
      <fieldset
        disabled={busy || Boolean(intent)}
        onChange={() => setConfirm(false)}
      >
        <label>
          Đợt đang nhận tiền
          <select
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            required
          >
            <option value="">Chọn đợt</option>
            {eligible.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.fundCode}
              </option>
            ))}
          </select>
        </label>
        <label>
          Căn hộ
          <select
            value={apartmentId}
            onChange={(e) => setApartmentId(e.target.value)}
            required
          >
            <option value="">Chọn căn hộ</option>
            {apartments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.roomNumber}
              </option>
            ))}
          </select>
        </label>
        <label>
          Số tiền (đ)
          <input
            type="number"
            min="1"
            step="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </label>
        <label>
          Người nộp
          <input
            value={payer}
            onChange={(e) => setPayer(e.target.value)}
            minLength={2}
            maxLength={120}
            required
          />
        </label>
        <label>
          Hình thức
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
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
      {intent ? (
        <button type="button" disabled={busy} onClick={submit}>
          {busy ? "Đang xác minh…" : "Thử lại đúng yêu cầu đang chờ"}
        </button>
      ) : confirm ? (
        <div className="confirm-box">
          <p>
            Xác nhận căn <strong>{apt?.roomNumber}</strong> ủng hộ{" "}
            <strong>{formatVnd(amount)}</strong> cho{" "}
            <strong>{selected?.name}</strong> bằng {formatPaymentMethod(method)}
            ?
          </p>
          <button type="button" disabled={busy} onClick={submit}>
            Xác nhận ghi nhận
          </button>
          <button
            type="button"
            className="link"
            onClick={() => setConfirm(false)}
          >
            Sửa lại
          </button>
        </div>
      ) : (
        <button>Kiểm tra & ghi nhận</button>
      )}
    </form>
  );
}
