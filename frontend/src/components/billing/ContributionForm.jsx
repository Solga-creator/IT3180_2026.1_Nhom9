import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/useAuth.js";
import { api } from "../../services/api.js";
import {
  formatVnd,
  formatPaymentMethod,
  formatFundName,
} from "../../utils/format.js";
import {
  buildQuery,
  defaultIntentStorage,
  pendingKey,
  readIntent,
  saveIntent,
  clearIntent,
  shouldClearPendingIntent,
  createIntent,
  integerAmount,
} from "../../services/billingRequests.mjs";
import { useDebouncedValue } from "../../hooks/useDebouncedValue.js";
import { Feedback } from "./FinancialUI.jsx";

export default function ContributionForm({
  apartments,
  onSaved,
  refresh = 0,
}) {
  const { user, logout } = useAuth();
  const storage = useMemo(() => defaultIntentStorage(), []);
  const storageKey = pendingKey(user.id, "contribution");
  const initialSaved = useMemo(
    () => readIntent(storage, storageKey),
    [storage, storageKey],
  );

  const [intent, setIntent] = useState(initialSaved);
  const [campaignId, setCampaignId] = useState(
    String(initialSaved?.payload.campaignId || ""),
  );
  const [apartmentId, setApartmentId] = useState(
    String(initialSaved?.payload.apartmentId || ""),
  );
  const [amount, setAmount] = useState(
    String(initialSaved?.payload.amount || ""),
  );
  const [payer, setPayer] = useState(initialSaved?.payload.payerName || "");
  const [method, setMethod] = useState(
    initialSaved?.payload.paymentMethod || "CASH",
  );
  const [note, setNote] = useState(initialSaved?.payload.note || "");
  const [confirm, setConfirm] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // S2-BUG-004: server-backed paginated active campaigns with debounced search
  const [campaignSearch, setCampaignSearch] = useState("");
  const debouncedSearch = useDebouncedValue(campaignSearch, 250);
  const campaignBaseKey = `${debouncedSearch.trim()}\u0000${refresh}`;
  const [prevCampaignBaseKey, setPrevCampaignBaseKey] =
    useState(campaignBaseKey);
  const [campaignPage, setCampaignPage] = useState(1);
  if (prevCampaignBaseKey !== campaignBaseKey) {
    setPrevCampaignBaseKey(campaignBaseKey);
    if (campaignPage !== 1) setCampaignPage(1);
  }
  const activePage = prevCampaignBaseKey !== campaignBaseKey ? 1 : campaignPage;
  const campaignQuery = buildQuery({
    activeOnly: "true",
    pageSize: 100,
    page: activePage,
    search: debouncedSearch.trim(),
  });
  const campaignRequestKey = `${campaignQuery}\u0000${refresh}`;
  const [campaignState, setCampaignState] = useState({
    requestKey: null,
    items: [],
    cache: {},
    pagination: null,
    error: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    api(`/api/campaigns?${campaignQuery}`, { signal: controller.signal })
      .then((data) => {
        if (!active) return;
        const incoming = data.items || [];
        setCampaignState((prev) => {
          const nextCache = { ...prev.cache };
          for (const item of incoming) nextCache[String(item.id)] = item;
          const base = activePage === 1 ? [] : prev.items;
          const map = new Map(base.map((item) => [item.id, item]));
          for (const item of incoming) map.set(item.id, item);
          return {
            requestKey: campaignRequestKey,
            items: Array.from(map.values()),
            cache: nextCache,
            pagination: data.pagination || null,
            error: "",
          };
        });
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        if (!active) return;
        setCampaignState((prev) => ({
          ...prev,
          requestKey: campaignRequestKey,
          error: err.message,
        }));
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [activePage, campaignQuery, campaignRequestKey]);

  const campaignsLoading = campaignState.requestKey !== campaignRequestKey;
  const campaignItems = campaignState.items;
  const campaignCache = campaignState.cache;
  const campaignPagination = campaignState.pagination;
  const campaignsError = campaignsLoading ? "" : campaignState.error;

  const selectedCampaign =
    campaignItems.find((c) => String(c.id) === campaignId) ||
    campaignCache[campaignId] ||
    null;
  const missingSelectedOption =
    Boolean(campaignId) &&
    !campaignItems.some((c) => String(c.id) === campaignId);
  const apt = apartments.find((a) => String(a.id) === apartmentId);
  const hasMoreCampaigns =
    Boolean(campaignPagination) &&
    campaignPagination.page < campaignPagination.totalPages;

  function discardPendingIntent() {
    clearIntent(storage, storageKey);
    setIntent(null);
    setConfirm(false);
    setConfirmDiscard(false);
    setSessionExpired(false);
    setError("");
  }

  async function submit() {
    setBusy(true);
    setError("");
    setSessionExpired(false);
    setConfirmDiscard(false);
    let next = intent;
    try {
      if (!next) {
        next = createIntent({
          campaignId: Number(campaignId),
          apartmentId: Number(apartmentId),
          amount: integerAmount(amount),
          paymentMethod: method,
          payerName: payer.trim(),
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
      const data = await api("/api/contributions", {
        method: "POST",
        body: JSON.stringify(next.payload),
        suppressUnauthorizedHandler: true,
      });
      clearIntent(storage, storageKey);
      setIntent(null);
      setConfirm(false);
      setConfirmDiscard(false);
      setAmount("");
      setPayer("");
      setNote("");
      onSaved(data);
    } catch (err) {
      if (shouldClearPendingIntent(err.status)) {
        clearIntent(storage, storageKey);
        setIntent(null);
        setConfirm(false);
        setError(err.message);
      } else if (err.status === 401) {
        setSessionExpired(true);
        setError(
          "Phiên đăng nhập đã hết hạn. Mã yêu cầu đóng góp đang chờ đã được giữ nguyên an toàn để bạn đăng nhập lại và thử lại mà không bị ghi nhận trùng.",
        );
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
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
      <h2>Ghi nhận đóng góp</h2>
      <Feedback error={error || campaignsError} />

      {intent && (
        <div className="warning-box" role="status">
          Yêu cầu đóng góp{" "}
          <strong className="mono">{formatVnd(intent.payload.amount)}</strong>{" "}
          đang chờ xác định kết quả. Thử lại sẽ giữ nguyên mã yêu cầu để tránh
          ghi nhận trùng.
        </div>
      )}

      <fieldset
        disabled={busy || Boolean(intent)}
        onChange={() => setConfirm(false)}
      >
        <label>
          Tìm đợt / mã quỹ
          <input
            type="search"
            value={campaignSearch}
            onChange={(e) => {
              setCampaignSearch(e.target.value);
            }}
            placeholder="Nhập tên đợt hoặc mã quỹ…"
            maxLength={120}
          />
        </label>

        <label>
          Đợt đang nhận tiền
          <select
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            required
          >
            <option value="">
              {campaignsLoading && !campaignItems.length
                ? "Đang tải danh sách đợt…"
                : "Chọn đợt"}
            </option>
            {missingSelectedOption && (
              <option value={campaignId}>
                {selectedCampaign
                  ? `${selectedCampaign.name} · ${formatFundName(selectedCampaign.fundCode)}`
                  : `Đợt #${campaignId} (đang chọn)`}
              </option>
            )}
            {campaignItems.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {formatFundName(c.fundCode)}
              </option>
            ))}
          </select>
        </label>

        {!campaignsLoading && !campaignsError && campaignItems.length === 0 && (
          <p className="hint" style={{ marginTop: 0 }}>
            Chưa có đợt vận động nào đang mở và trong thời hạn nhận đóng góp hôm
            nay.
          </p>
        )}

        {hasMoreCampaigns && (
          <div className="row-actions">
            <button
              type="button"
              className="secondary"
              disabled={campaignsLoading || busy || Boolean(intent)}
              onClick={() => setCampaignPage((p) => p + 1)}
            >
              {campaignsLoading
                ? "Đang tải thêm…"
                : `Tải thêm đợt đang mở (${campaignItems.length}/${campaignPagination.totalItems})`}
            </button>
          </div>
        )}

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

      <div style={{ marginTop: "var(--space-4)" }}>
        {intent ? (
          <div style={{ display: "grid", gap: "var(--space-3)" }}>
            <div className="row-actions">
              <button type="button" disabled={busy} onClick={submit}>
                {busy ? "Đang xác minh…" : "Thử lại đúng yêu cầu đang chờ"}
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
                  Chỉ hủy yêu cầu treo sau khi bạn đã kiểm tra lịch sử đóng góp
                  và chắc chắn khoản trước chưa được ghi nhận.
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
        ) : confirm ? (
          <div className="confirm-box" style={{ marginBottom: 0 }}>
            <p>
              Xác nhận căn <strong>{apt?.roomNumber}</strong> ủng hộ{" "}
              <strong className="mono">{formatVnd(amount)}</strong> cho{" "}
              <strong>{selectedCampaign?.name || `Đợt #${campaignId}`}</strong>{" "}
              bằng {formatPaymentMethod(method)}?
            </p>
            <div className="row-actions">
              <button type="button" disabled={busy} onClick={submit}>
                Xác nhận ghi nhận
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
          <button type="submit">Kiểm tra & ghi nhận</button>
        )}
      </div>
    </form>
  );
}
