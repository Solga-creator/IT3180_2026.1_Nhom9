import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { formatDateTime } from "../utils/format.js";
import { Feedback, Pager } from "../components/billing/FinancialUI.jsx";
import { Icon } from "../components/ui/Icons.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

const ENTITY_OPTIONS = [
  { value: "APARTMENT", label: "Căn hộ" },
  { value: "FEE_RATE", label: "Đơn giá phí" },
  { value: "APARTMENT_BILL", label: "Hóa đơn căn hộ" },
  { value: "FEE_PAYMENT", label: "Biên lai thu phí" },
  { value: "CONTRIBUTION", label: "Đóng góp quỹ" },
  { value: "CAMPAIGN", label: "Đợt vận động" },
  { value: "RESIDENT", label: "Nhân khẩu" },
  { value: "RESIDENCY_EVENT", label: "Biến động cư trú" },
  { value: "USER_ROLE", label: "Phân quyền tài khoản" },
];

const ENTITY_LABEL_MAP = Object.fromEntries(
  ENTITY_OPTIONS.map((item) => [item.value, item.label]),
);

function actionTone(action = "") {
  const upper = String(action).toUpperCase();
  if (upper.includes("VOID") || upper.includes("CANCEL") || upper.includes("DELETE")) {
    return "danger";
  }
  if (
    upper.includes("CREATE") ||
    upper.includes("ISSUE") ||
    upper.includes("RECORD") ||
    upper.includes("PAYMENT") ||
    upper.includes("GENERATE")
  ) {
    return "positive";
  }
  if (upper.includes("UPDATE") || upper.includes("REPLACE") || upper.includes("CLOSE")) {
    return "warning";
  }
  return "info";
}

export default function AuditLogsPage() {
  const [params, setParams] = useSearchParams();
  const [refresh, setRefresh] = useState(0);
  const actorIdParam = params.get("actorId") || "";
  const [actorIdDraft, setActorIdDraft] = useState(actorIdParam);
  const [prevActorId, setPrevActorId] = useState(actorIdParam);
  if (prevActorId !== actorIdParam) {
    setPrevActorId(actorIdParam);
    setActorIdDraft(actorIdParam);
  }
  const debouncedActorId = useDebouncedValue(actorIdDraft, 250);

  useEffect(() => {
    const trimmed = debouncedActorId.trim();
    if (debouncedActorId !== actorIdDraft) return;
    const valid = /^\d+$/.test(trimmed) && Number(trimmed) >= 1 ? trimmed : "";
    if (valid === actorIdParam) return;
    if (trimmed && !valid) return;
    const next = new URLSearchParams(params);
    if (valid) next.set("actorId", valid);
    else next.delete("actorId");
    next.delete("page");
    setParams(next, { replace: true });
  }, [debouncedActorId, actorIdDraft, actorIdParam, params, setParams]);

  const query = useFinancialQuery(
    "/api/audit-logs?" + params.toString(),
    refresh,
  );

  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Nhật ký kiểm toán</h1>
          <p className="page-subtitle">
            Theo dõi toàn bộ thao tác tài chính, cư trú và phân quyền trong hệ
            thống.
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
        </div>
      </div>

      <Feedback error={query.error} />

      <div className="filter-bar">
        <label>
          Đối tượng
          <select
            value={params.get("entity") || ""}
            onChange={(e) => filter("entity", e.target.value)}
          >
            <option value="">Tất cả</option>
            {ENTITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} ({opt.value})
              </option>
            ))}
          </select>
        </label>
        <label>
          Từ ngày
          <input
            type="date"
            value={params.get("from") || ""}
            onChange={(e) => filter("from", e.target.value)}
          />
        </label>
        <label>
          Đến ngày
          <input
            type="date"
            value={params.get("to") || ""}
            onChange={(e) => filter("to", e.target.value)}
          />
        </label>
        <label>
          ID người thực hiện
          <input
            type="number"
            min="1"
            step="1"
            value={actorIdDraft}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "" || (/^\d+$/.test(v) && Number(v) >= 1)) {
                setActorIdDraft(v);
              }
            }}
          />
        </label>
      </div>

      {query.loading ? (
        <p className="muted">Đang tải nhật ký kiểm toán…</p>
      ) : !query.data?.items.length ? (
        <div className="empty-state">
          Không có bản ghi nhật ký nào phù hợp với bộ lọc hiện tại.
        </div>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Thời gian VN</th>
                  <th>Người thực hiện</th>
                  <th>Thao tác</th>
                  <th>Đối tượng</th>
                  <th>Chi tiết thay đổi</th>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((log) => (
                  <tr key={log.id}>
                    <td className="mono" style={{ whiteSpace: "nowrap" }}>
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td>
                      <strong>
                        {log.actorFullName || log.actorUsername || "Hệ thống"}
                      </strong>
                      {log.actorId && (
                        <small className="mono">ID #{log.actorId}</small>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "grid", gap: "var(--space-1)" }}>
                        <span>{log.summary}</span>
                        <div>
                          <StatusBadge
                            status={log.action}
                            label={log.action}
                            tone={actionTone(log.action)}
                          />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "grid", gap: "var(--space-1)" }}>
                        <div>
                          <StatusBadge
                            status={log.entityType}
                            label={
                              ENTITY_LABEL_MAP[log.entityType] || log.entityType
                            }
                            tone="neutral"
                          />
                        </div>
                        {log.entityId != null && (
                          <small className="mono">#{log.entityId}</small>
                        )}
                      </div>
                    </td>
                    <td style={{ minWidth: 220, maxWidth: 420 }}>
                      <details>
                        <summary style={{ cursor: "pointer" }}>
                          Xem dữ liệu trước / sau
                        </summary>
                        <div
                          style={{
                            display: "grid",
                            gap: "var(--space-2)",
                            marginTop: "var(--space-2)",
                          }}
                        >
                          {log.reason && (
                            <p style={{ margin: 0, fontSize: "0.85rem" }}>
                              <strong>Lý do:</strong> {log.reason}
                            </p>
                          )}
                          <pre style={{ maxWidth: "100%" }}>
                            Trước:{" "}
                            {JSON.stringify(log.beforeData ?? null, null, 2)}
                          </pre>
                          <pre style={{ maxWidth: "100%" }}>
                            Sau:{" "}
                            {JSON.stringify(log.afterData ?? null, null, 2)}
                          </pre>
                        </div>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            pagination={query.data?.pagination}
            onPage={(n) => filter("page", String(n))}
          />
        </>
      )}
    </section>
  );
}
