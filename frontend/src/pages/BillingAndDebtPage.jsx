import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/useAuth.js";
import { api } from "../services/api.js";
import {
  currentPeriodCode,
  formatBillStatus,
  formatVnd,
} from "../utils/format.js";
import { buildQuery } from "../services/billingRequests.mjs";
import {
  Feedback,
  Pager,
  Modal,
  PrintDialog,
  Totals,
} from "../components/billing/FinancialUI.jsx";
import BillPanel from "../components/billing/BillPanel.jsx";
export default function BillingAndDebtPage() {
  const { user } = useAuth(),
    canGenerate = ["ADMIN", "ACCOUNTANT"].includes(user.role),
    [params, setParams] = useSearchParams();
  const p = params.get("period") || currentPeriodCode(),
    page = Number(params.get("page") || 1),
    search = params.get("search") || "",
    status = params.get("status") || "";
  const [refresh, setRefresh] = useState(0),
    [selected, setSelected] = useState([]),
    [active, setActive] = useState(null),
    [preview, setPreview] = useState(null),
    [documents, setDocuments] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const query = useFinancialQuery(
    `/api/billing-periods/${p}/bills?${buildQuery({ page, search, status })}`,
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
  return (
    <section>
      <h1>Bảng thu & Công nợ</h1>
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
        <label>
          Tìm phòng / Chủ hộ
          <input
            value={search}
            onChange={(e) => filters({ search: e.target.value })}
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
            <option value="PAID">Đã đủ</option>
          </select>
        </label>
        <button className="secondary" onClick={() => setRefresh((v) => v + 1)}>
          Tải lại
        </button>
        {canGenerate && (
          <button disabled={busy} onClick={viewPreview}>
            Xem trước kỳ mới
          </button>
        )}
      </div>
      <Totals totals={query.data?.totals} />
      {query.loading ? (
        <p>Đang tải bảng thu…</p>
      ) : !query.data?.items.length ? (
        <p>Không có hóa đơn phù hợp trong kỳ.</p>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>
                    <span className="sr-only">Chọn in</span>
                  </th>
                  <th>Phòng / Chủ hộ</th>
                  <th>Phải thu</th>
                  <th>Đã nộp</th>
                  <th>Còn nợ</th>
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
                      <strong>{b.roomNumberSnapshot}</strong>
                      <small>{b.payerNameSnapshot}</small>
                    </td>
                    <td>{formatVnd(b.totalDue)}</td>
                    <td>{formatVnd(b.totalPaid)}</td>
                    <td>
                      <strong>{formatVnd(b.debtAmount)}</strong>
                    </td>
                    <td>{formatBillStatus(b.status)}</td>
                    <td>
                      <button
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
          <button
            disabled={!selected.length || busy}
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
            In {selected.length || ""} giấy báo đã chọn
          </button>
        </>
      )}
      {preview && (
        <Modal
          title={`Xem trước kỳ ${preview.period}`}
          busy={busy}
          onClose={() => setPreview(null)}
        >
          <Feedback error={error} />
          <p>
            <strong>{preview.totals.eligibleCount}</strong> căn đủ điều kiện ·
            Bỏ qua {preview.totals.skippedCount} căn · Tổng{" "}
            <strong>{formatVnd(preview.totals.totalDue)}</strong>
          </p>
          <p className="hint">
            Bản xem trước có hiệu lực 10 phút. Dữ liệu thay đổi sẽ yêu cầu xem
            trước lại.
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th>Diện tích</th>
                  <th>Đơn giá DV / QL</th>
                  <th>Phải thu</th>
                </tr>
              </thead>
              <tbody>
                {preview.eligible.map((b) => (
                  <tr key={b.apartmentId}>
                    <td>{b.roomNumber}</td>
                    <td>{b.area} m²</td>
                    <td>
                      {formatVnd(b.serviceUnitPrice)} /{" "}
                      {formatVnd(b.managementUnitPrice)}
                    </td>
                    <td>{formatVnd(b.totalDue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.skipped.map((b) => (
            <p key={b.apartmentId} className="hint">
              Bỏ qua {b.roomNumber}: {b.reason}
            </p>
          ))}
          <button
            disabled={busy || !preview.eligible.length}
            onClick={generate}
          >
            Xác nhận phát hành
          </button>
        </Modal>
      )}
      {active && (
        <BillPanel
          bill={active}
          onClose={() => setActive(null)}
          onChange={() => setRefresh((v) => v + 1)}
          onPrint={setDocuments}
        />
      )}
      {documents && (
        <PrintDialog documents={documents} onClose={() => setDocuments(null)} />
      )}
    </section>
  );
}
