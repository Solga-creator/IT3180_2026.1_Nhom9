import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import { currentPeriodCode, formatVnd } from "../utils/format.js";
import { buildQuery } from "../services/billingRequests.mjs";
import {
  Feedback,
  Pager,
  Modal,
  PrintDialog,
  Totals,
} from "../components/billing/FinancialUI.jsx";
import BillPanel from "../components/billing/BillPanel.jsx";
import { Icon } from "../components/ui/Icons.jsx";
import { RoomBadge } from "../components/ui/RoomBadge.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

export default function BillingAndDebtPage() {
  const { user } = useAuth();
  const canGenerate = ["ADMIN", "ACCOUNTANT"].includes(user.role);
  const [params, setParams] = useSearchParams();

  const p = params.get("period") || currentPeriodCode();
  const rawPage = Number(params.get("page") || 1);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const search = params.get("search") || "";
  const status = params.get("status") || "";

  const [searchDraft, setSearchDraft] = useState(search);
  const [prevSearch, setPrevSearch] = useState(search);
  if (prevSearch !== search) {
    setPrevSearch(search);
    setSearchDraft(search);
  }
  const debouncedSearch = useDebouncedValue(searchDraft, 250);

  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState([]);
  const [prevPeriod, setPrevPeriod] = useState(p);
  if (prevPeriod !== p) {
    setPrevPeriod(p);
    if (selected.length) setSelected([]);
  }
  const [active, setActive] = useState(null);
  const [preview, setPreview] = useState(null);
  const [documents, setDocuments] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (debouncedSearch !== searchDraft || debouncedSearch === search) return;
    const next = new URLSearchParams(params);
    if (debouncedSearch) next.set("search", debouncedSearch);
    else next.delete("search");
    next.delete("page");
    setParams(next, { replace: true });
  }, [debouncedSearch, searchDraft, search, params, setParams]);

  const query = useFinancialQuery(
    `/api/billing-periods/${p}/bills?${buildQuery({
      page,
      search,
      status,
    })}`,
    refresh,
  );

  function filters(values) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, String(value));
      else next.delete(key);
    }
    if (!("page" in values)) next.delete("page");
    setSelected([]);
    setParams(next);
  }

  async function viewPreview() {
    setBusy(true);
    setError("");
    try {
      setPreview(
        await api("/api/billing-periods/preview", {
          method: "POST",
          body: JSON.stringify({ period: p }),
        }),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setBusy(true);
    setError("");
    try {
      await api("/api/billing-periods/generate", {
        method: "POST",
        body: JSON.stringify({ period: p, previewToken: preview.previewToken }),
      });
      setPreview(null);
      setMessage(`Đã phát hành kỳ ${p}.`);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.message);
      if (err.status === 409) setPreview(null);
    } finally {
      setBusy(false);
    }
  }

  const blockedCount = preview?.blocked?.length ?? 0;

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Bảng thu & Công nợ</h1>
          <p className="page-subtitle">
            Theo dõi hóa đơn dịch vụ, quản lý, công nợ từng căn hộ và phát hành
            kỳ thu mới.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="secondary"
            onClick={() => setRefresh((v) => v + 1)}
          >
            <Icon name="refresh" size={16} />
            <span>Tải lại</span>
          </button>
          {canGenerate && (
            <button type="button" disabled={busy} onClick={viewPreview}>
              <Icon name="plus" size={16} />
              <span>Xem trước kỳ mới</span>
            </button>
          )}
        </div>
      </div>

      <Feedback error={error || query.error} message={message} />

      <div className="filter-bar">
        <label>
          Kỳ thu
          <input
            type="month"
            value={p}
            onChange={(e) => {
              if (e.target.value) filters({ period: e.target.value });
            }}
          />
        </label>
        <label style={{ flex: 1, minWidth: 220 }}>
          Tìm phòng / Chủ hộ
          <input
            type="search"
            value={searchDraft}
            onChange={(e) => {
              setSearchDraft(e.target.value);
              setSelected([]);
            }}
            placeholder="Nhập số phòng hoặc tên chủ hộ…"
            maxLength={120}
          />
        </label>
        <label>
          Trạng thái
          <select
            value={status}
            onChange={(e) => filters({ status: e.target.value })}
          >
            <option value="">Tất cả</option>
            <option value="UNPAID">Chưa nộp</option>
            <option value="PARTIAL">Nộp một phần</option>
            <option value="PAID">Đã nộp đủ</option>
          </select>
        </label>
      </div>

      <Totals totals={query.data?.totals} />

      {query.loading ? (
        <p className="muted">Đang tải bảng thu…</p>
      ) : !query.data?.items.length ? (
        <div className="empty-state">
          Không có hóa đơn phù hợp trong kỳ {p}.
        </div>
      ) : (
        <>
          {selected.length > 0 && (
            <div className="confirm-box">
              <div
                className="row-actions"
                style={{ justifyContent: "space-between" }}
              >
                <span>
                  Đã chọn <strong className="mono">{selected.length}</strong>{" "}
                  giấy báo để in hàng loạt.
                </span>
                <div className="row-actions">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        setDocuments(
                          (
                            await api(
                              `/api/billing-periods/${p}/notices?billIds=${selected.join(",")}`,
                            )
                          ).notices,
                        );
                      } catch (err) {
                        setError(err.message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Icon name="printer" size={16} />
                    <span>In {selected.length} giấy báo đã chọn</span>
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => setSelected([])}
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>
                    <span className="sr-only">Chọn in</span>
                  </th>
                  <th>Phòng / Chủ hộ</th>
                  <th className="num-col">Phải thu</th>
                  <th className="num-col">Đã nộp</th>
                  <th className="num-col">Còn nợ</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <input
                        aria-label={`Chọn in căn ${b.roomNumberSnapshot}`}
                        type="checkbox"
                        checked={selected.includes(b.id)}
                        onChange={(e) =>
                          setSelected((old) =>
                            e.target.checked
                              ? [...old, b.id]
                              : old.filter((n) => n !== b.id),
                          )
                        }
                      />
                    </td>
                    <td>
                      <div className="row-actions">
                        <RoomBadge roomNumber={b.roomNumberSnapshot} />
                        <span>{b.payerNameSnapshot}</span>
                      </div>
                    </td>
                    <td className="num-col">{formatVnd(b.totalDue)}</td>
                    <td className="num-col">{formatVnd(b.totalPaid)}</td>
                    <td className="num-col">
                      <strong>{formatVnd(b.debtAmount)}</strong>
                    </td>
                    <td>
                      <StatusBadge status={b.status} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => setActive(b)}
                      >
                        Chi tiết / Thu / In
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pager
            pagination={query.data.pagination}
            onPage={(n) => filters({ page: n })}
          />
        </>
      )}

      {preview && (
        <Modal
          title={`Xem trước kỳ ${preview.period}`}
          busy={busy}
          onClose={() => setPreview(null)}
        >
          <Feedback error={error} />

          <div className="kpi-grid" style={{ marginTop: "var(--space-2)" }}>
            <div className="kpi-card">
              <span className="kpi-label">Căn đủ điều kiện</span>
              <span className="kpi-value">{preview.totals.eligibleCount}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Căn bỏ qua</span>
              <span className="kpi-value">{preview.totals.skippedCount}</span>
            </div>
            {blockedCount > 0 && (
              <div className="kpi-card">
                <span className="kpi-label">Căn bị chặn (thiếu Chủ hộ)</span>
                <span className="kpi-value">{blockedCount}</span>
              </div>
            )}
            <div className="kpi-card">
              <span className="kpi-label">Tổng dự kiến phát hành</span>
              <span className="kpi-value">
                {formatVnd(preview.totals.totalDue)}
              </span>
            </div>
          </div>

          {blockedCount > 0 && (
            <div className="error" role="alert">
              <p style={{ marginBottom: "var(--space-2)" }}>
                <strong>
                  Không thể phát hành kỳ {preview.period}: có {blockedCount} căn
                  hộ đang có cư dân nhưng thiếu Chủ hộ hợp lệ.
                </strong>
              </p>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: "1.2rem",
                  display: "grid",
                  gap: "var(--space-2)",
                }}
              >
                {preview.blocked.map((b) => {
                  const activeCount = b.activeMemberCount ?? b.activeResidentCount;
                  return (
                  <li key={b.apartmentId}>
                    <div className="row-actions">
                      <RoomBadge roomNumber={b.roomNumber} />
                      <span>
                        {b.reason}
                        {activeCount != null
                          ? ` (${activeCount} nhân khẩu đang cư trú)`
                          : ""}
                      </span>
                      <Link
                        to={`/residents?apartmentId=${b.apartmentId}&room=${encodeURIComponent(b.roomNumber)}`}
                        onClick={() => setPreview(null)}
                      >
                        Cập nhật Chủ hộ
                      </Link>
                    </div>
                  </li>
                  );
                })}
              </ul>
            </div>
          )}

          <p className="hint">
            Bản xem trước có hiệu lực 10 phút. Dữ liệu thay đổi sẽ yêu cầu xem
            trước lại.
          </p>

          <div className="table-scroll" style={{ marginBottom: "var(--space-4)" }}>
            <table>
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th className="num-col">Diện tích</th>
                  <th className="num-col">Đơn giá DV / QL</th>
                  <th className="num-col">Phải thu</th>
                </tr>
              </thead>
              <tbody>
                {preview.eligible.map((b) => (
                  <tr key={b.apartmentId}>
                    <td>
                      <RoomBadge roomNumber={b.roomNumber} />
                    </td>
                    <td className="num-col">{b.area} m²</td>
                    <td className="num-col">
                      {formatVnd(b.serviceUnitPrice)} /{" "}
                      {formatVnd(b.managementUnitPrice)}
                    </td>
                    <td className="num-col">{formatVnd(b.totalDue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview.skipped.length > 0 && (
            <div style={{ marginBottom: "var(--space-4)" }}>
              {preview.skipped.map((b) => (
                <p key={b.apartmentId} className="hint" style={{ marginBottom: "var(--space-1)" }}>
                  Bỏ qua căn {b.roomNumber}: {b.reason}
                </p>
              ))}
            </div>
          )}

          <div className="row-actions">
            <button
              type="button"
              disabled={busy || blockedCount > 0 || !preview.eligible.length}
              onClick={generate}
            >
              {busy ? "Đang phát hành…" : "Xác nhận phát hành"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setPreview(null)}
            >
              Đóng
            </button>
          </div>
        </Modal>
      )}

      {active && (
        <BillPanel
          bill={active}
          onClose={() => setActive(null)}
          onChange={() => {
            setSelected([]);
            setRefresh((v) => v + 1);
          }}
          onPrint={setDocuments}
        />
      )}
      {documents && (
        <PrintDialog documents={documents} onClose={() => setDocuments(null)} />
      )}
    </section>
  );
}
