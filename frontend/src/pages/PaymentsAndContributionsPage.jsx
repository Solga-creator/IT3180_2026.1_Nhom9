import { useEffect, useState } from "react";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import {
  currentPeriodCode,
  formatBillStatus,
  formatDateTime,
  formatPaymentMethod,
  formatVnd,
} from "../utils/format.js";

export default function PaymentsAndContributionsPage() {
  const { user } = useAuth();
  const canCollect = user.role === "ADMIN" || user.role === "TREASURER";

  const [periodCode, setPeriodCode] = useState(currentPeriodCode());
  const [unpaidBills, setUnpaidBills] = useState([]);
  const [selectedBillId, setSelectedBillId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("CASH");
  const [payerName, setPayerName] = useState("");
  const [payNote, setPayNote] = useState("");
  const [receiptData, setReceiptData] = useState(null);

  const [campaigns, setCampaigns] = useState([]);
  const [apartments, setApartments] = useState([]);
  const [contributions, setContributions] = useState([]);
  const [campaignId, setCampaignId] = useState("");
  const [apartmentId, setApartmentId] = useState("");
  const [contribAmount, setContribAmount] = useState("");
  const [contribMethod, setContribMethod] = useState("CASH");
  const [contributorName, setContributorName] = useState("");
  const [contribNote, setContribNote] = useState("");

  const [busyPay, setBusyPay] = useState(false);
  const [busyContrib, setBusyContrib] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function refreshData(targetPeriod = periodCode) {
    const [billsRes, campaignsRes, aptsRes, contribsRes] = await Promise.all([
      api(`/api/bills/unpaid?period=${encodeURIComponent(targetPeriod)}`),
      api("/api/campaigns"),
      api("/api/apartments"),
      api("/api/contributions"),
    ]);

    const nextBills = billsRes.bills || [];
    setUnpaidBills(nextBills);
    setSelectedBillId((prev) => {
      const found = nextBills.find((b) => String(b.id) === prev);
      if (found) return prev;
      return nextBills[0] ? String(nextBills[0].id) : "";
    });
    if (nextBills[0]) {
      setPayAmount(String(nextBills[0].debtAmount));
      setPayerName(nextBills[0].headResidentName || "");
    }

    const openCampaigns = (campaignsRes.campaigns || []).filter(
      (c) => c.status === "OPEN",
    );
    setCampaigns(openCampaigns);
    setCampaignId((prev) => {
      if (openCampaigns.some((c) => String(c.id) === prev)) return prev;
      return openCampaigns[0] ? String(openCampaigns[0].id) : "";
    });

    const nextApts = aptsRes.apartments || [];
    setApartments(nextApts);
    setApartmentId((prev) => {
      if (nextApts.some((a) => String(a.id) === prev)) return prev;
      return nextApts[0] ? String(nextApts[0].id) : "";
    });

    setContributions(contribsRes.contributions || []);
  }

  useEffect(() => {
    let active = true;
    const initPeriod = currentPeriodCode();
    Promise.all([
      api(`/api/bills/unpaid?period=${encodeURIComponent(initPeriod)}`),
      api("/api/campaigns"),
      api("/api/apartments"),
      api("/api/contributions"),
    ])
      .then(([billsRes, campaignsRes, aptsRes, contribsRes]) => {
        if (!active) return;
        const nextBills = billsRes.bills || [];
        setUnpaidBills(nextBills);
        if (nextBills[0]) {
          setSelectedBillId(String(nextBills[0].id));
          setPayAmount(String(nextBills[0].debtAmount));
          setPayerName(nextBills[0].headResidentName || "");
        }
        const openCampaigns = (campaignsRes.campaigns || []).filter(
          (c) => c.status === "OPEN",
        );
        setCampaigns(openCampaigns);
        if (openCampaigns[0]) setCampaignId(String(openCampaigns[0].id));
        const nextApts = aptsRes.apartments || [];
        setApartments(nextApts);
        if (nextApts[0]) setApartmentId(String(nextApts[0].id));
        setContributions(contribsRes.contributions || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  function onSelectBill(idStr) {
    setSelectedBillId(idStr);
    const chosen = unpaidBills.find((b) => String(b.id) === idStr);
    if (chosen) {
      setPayAmount(String(chosen.debtAmount));
      setPayerName(chosen.headResidentName || "");
    }
  }

  async function onRecordPayment(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusyPay(true);
    try {
      const data = await api("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          apartmentBillId: Number(selectedBillId),
          amount: Number(payAmount),
          paymentMethod: payMethod,
          payerName,
          note: payNote,
        }),
      });
      setReceiptData(data);
      setMessage(
        `Đã thu ${formatVnd(data.payment.amount)} cho căn ${data.payment.roomNumber} (${formatBillStatus(data.bill.status)}).`,
      );
      setPayNote("");
      await refreshData(periodCode);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyPay(false);
    }
  }

  async function onRecordContribution(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusyContrib(true);
    try {
      const data = await api("/api/contributions", {
        method: "POST",
        body: JSON.stringify({
          campaignId: Number(campaignId),
          apartmentId: Number(apartmentId),
          amount: Number(contribAmount),
          paymentMethod: contribMethod,
          contributorName,
          note: contribNote,
        }),
      });
      setMessage(
        `Đã ghi nhận căn ${data.contribution.roomNumber} ủng hộ ${formatVnd(data.contribution.amount)} vào ${data.contribution.campaignName}.`,
      );
      setContribAmount("");
      setContributorName("");
      setContribNote("");
      await refreshData(periodCode);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyContrib(false);
    }
  }

  const activeBill = unpaidBills.find((b) => String(b.id) === selectedBillId);

  return (
    <section>
      <div className="no-print">
        <h1>Thu phí & Quỹ đóng góp</h1>
        <p className="hint">
          Thủ quỹ BQT ghi nhận thu phí bắt buộc kèm biên lai (US-010) và ghi nhận ủng hộ tự nguyện theo đợt/quỹ (US-011).
        </p>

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
        {!canCollect && (
          <p className="hint">
            Chỉ Quản trị viên hoặc Thủ quỹ BQT được phép ghi nhận giao dịch thu tiền.
          </p>
        )}

        <div className="two-col">
          <form className="card form" onSubmit={onRecordPayment}>
            <h2>Thu phí bắt buộc & In biên lai (US-010)</h2>
            <label>
              Kỳ thu
              <input
                type="month"
                value={periodCode}
                onChange={(e) => {
                  const next = e.target.value;
                  setPeriodCode(next);
                  if (/^\d{4}-\d{2}$/.test(next)) {
                    setError("");
                    refreshData(next);
                  }
                }}
              />
            </label>
            <label>
              Hóa đơn căn hộ còn nợ
              <select
                value={selectedBillId}
                onChange={(e) => onSelectBill(e.target.value)}
                disabled={!canCollect || unpaidBills.length === 0}
                required
              >
                {unpaidBills.length === 0 ? (
                  <option value="">Không có hóa đơn còn nợ trong kỳ</option>
                ) : (
                  unpaidBills.map((b) => (
                    <option key={b.id} value={b.id}>
                      Phòng {b.roomNumber} — Còn nợ {formatVnd(b.debtAmount)} ({formatBillStatus(b.status)})
                    </option>
                  ))
                )}
              </select>
            </label>
            {activeBill && (
              <p className="hint">
                Phải thu: {formatVnd(activeBill.totalDue)} · Đã nộp:{" "}
                {formatVnd(activeBill.totalPaid)} · Còn nợ:{" "}
                <strong>{formatVnd(activeBill.debtAmount)}</strong>
              </p>
            )}
            <label>
              Số tiền nộp (VNĐ)
              <input
                type="number"
                min="1"
                step="1"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                disabled={!canCollect || unpaidBills.length === 0 || busyPay}
                required
              />
            </label>
            <label>
              Hình thức thanh toán
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                disabled={!canCollect || busyPay}
              >
                <option value="CASH">Tiền mặt</option>
                <option value="BANK_TRANSFER">Chuyển khoản</option>
              </select>
            </label>
            <label>
              Họ tên người nộp
              <input
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                minLength={2}
                maxLength={120}
                disabled={!canCollect || busyPay}
                required
              />
            </label>
            <label>
              Ghi chú
              <input
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                maxLength={255}
                disabled={!canCollect || busyPay}
              />
            </label>
            <button
              type="submit"
              disabled={!canCollect || unpaidBills.length === 0 || busyPay}
            >
              {busyPay ? "Đang ghi nhận…" : "Ghi nhận & Xuất biên lai"}
            </button>
          </form>

          <form className="card form" onSubmit={onRecordContribution}>
            <h2>Ghi nhận ủng hộ quỹ tự nguyện (US-011)</h2>
            <label>
              Đợt vận động / Quỹ đang mở
              <select
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                disabled={!canCollect || campaigns.length === 0}
                required
              >
                {campaigns.length === 0 ? (
                  <option value="">Chưa có đợt vận động đang mở</option>
                ) : (
                  campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.fundCode})
                    </option>
                  ))
                )}
              </select>
            </label>
            <label>
              Căn hộ ủng hộ
              <select
                value={apartmentId}
                onChange={(e) => setApartmentId(e.target.value)}
                disabled={!canCollect || apartments.length === 0}
                required
              >
                {apartments.map((a) => (
                  <option key={a.id} value={a.id}>
                    Phòng {a.roomNumber} ({a.area} m²)
                  </option>
                ))}
              </select>
            </label>
            <label>
              Số tiền ủng hộ (VNĐ)
              <input
                type="number"
                min="1"
                step="1"
                value={contribAmount}
                onChange={(e) => setContribAmount(e.target.value)}
                disabled={!canCollect || campaigns.length === 0 || busyContrib}
                required
              />
            </label>
            <label>
              Hình thức
              <select
                value={contribMethod}
                onChange={(e) => setContribMethod(e.target.value)}
                disabled={!canCollect || busyContrib}
              >
                <option value="CASH">Tiền mặt</option>
                <option value="BANK_TRANSFER">Chuyển khoản</option>
              </select>
            </label>
            <label>
              Người ủng hộ
              <input
                value={contributorName}
                onChange={(e) => setContributorName(e.target.value)}
                minLength={2}
                maxLength={120}
                disabled={!canCollect || busyContrib}
                required
              />
            </label>
            <label>
              Ghi chú
              <input
                value={contribNote}
                onChange={(e) => setContribNote(e.target.value)}
                maxLength={255}
                disabled={!canCollect || busyContrib}
              />
            </label>
            <button
              type="submit"
              disabled={!canCollect || campaigns.length === 0 || apartments.length === 0 || busyContrib}
            >
              {busyContrib ? "Đang lưu…" : "Ghi nhận ủng hộ"}
            </button>
          </form>
        </div>

        <h2>Danh sách ủng hộ tự nguyện gần đây</h2>
        {contributions.length === 0 ? (
          <p className="muted">Chưa có lượt ủng hộ nào.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Đợt / Quỹ</th>
                  <th>Phòng</th>
                  <th>Người ủng hộ</th>
                  <th>Hình thức</th>
                  <th>Số tiền</th>
                  <th>Người thu</th>
                  <th>Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {contributions.map((c) => (
                  <tr key={c.id}>
                    <td>{c.campaignName} ({c.fundCode})</td>
                    <td><strong>{c.roomNumber}</strong></td>
                    <td>{c.contributorName}</td>
                    <td>{formatPaymentMethod(c.paymentMethod)}</td>
                    <td><strong>{formatVnd(c.amount)}</strong></td>
                    <td>{c.recordedByName || "—"}</td>
                    <td className="muted">{formatDateTime(c.contributedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {receiptData && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Biên lai thu tiền"
        >
          <div className="modal-panel">
            <div className="printable-doc">
              <div className="doc-header">
                <h2>BIÊN LAI THU TIỀN CHUNG CƯ BLUEMOON</h2>
                <div className="muted">
                  Mã biên lai: <strong>{receiptData.receipt?.receiptNumber}</strong> · Kỳ:{" "}
                  <strong>{receiptData.payment.periodCode}</strong>
                </div>
              </div>
              <div className="doc-meta">
                <div>Căn hộ: <strong>{receiptData.payment.roomNumber}</strong></div>
                <div>Người nộp: <strong>{receiptData.payment.payerName}</strong></div>
                <div>Hình thức: <strong>{formatPaymentMethod(receiptData.payment.paymentMethod)}</strong></div>
                <div>Ngày thu: <strong>{formatDateTime(receiptData.receipt?.issuedAt)}</strong></div>
              </div>
              <p>
                Số tiền đã thu: <strong>{formatVnd(receiptData.payment.amount)}</strong>
              </p>
              <p className="hint">
                Tổng đã nộp kỳ này: {formatVnd(receiptData.bill.totalPaid)} · Còn nợ:{" "}
                {formatVnd(receiptData.bill.debtAmount)} ({formatBillStatus(receiptData.bill.status)})
              </p>
            </div>
            <div className="row-actions no-print" style={{ marginTop: "1rem", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => window.print()}>
                In biên lai
              </button>
              <button
                type="button"
                className="link"
                onClick={() => setReceiptData(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
