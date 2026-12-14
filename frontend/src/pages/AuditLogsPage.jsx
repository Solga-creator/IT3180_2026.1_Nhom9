import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { formatDateTime } from "../utils/format.js";
import { extractFeeRateDiffs } from "../services/billingRequests.mjs";
import { Feedback, Pager } from "../components/billing/FinancialUI.jsx";
import { Icon } from "../components/ui/Icons.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

const ENTITY_OPTIONS = [
  { value: "APARTMENT", label: "Căn hộ", icon: "building", domain: "dom-apt" },
  { value: "FEE_RATE", label: "Đơn giá phí", icon: "coins", domain: "dom-bill" },
  { value: "APARTMENT_BILL", label: "Hóa đơn căn hộ", icon: "invoice", domain: "dom-bill" },
  { value: "FEE_PAYMENT", label: "Biên lai thu phí", icon: "wallet", domain: "dom-pay" },
  { value: "CONTRIBUTION", label: "Đóng góp quỹ", icon: "heart", domain: "dom-pay" },
  { value: "CAMPAIGN", label: "Đợt vận động", icon: "sparkles", domain: "dom-pay" },
  { value: "RESIDENT", label: "Nhân khẩu", icon: "users", domain: "dom-res" },
  { value: "RESIDENCY_EVENT", label: "Biến động cư trú", icon: "history", domain: "dom-res" },
  { value: "USER_ROLE", label: "Phân quyền tài khoản", icon: "shield", domain: "dom-sec" },
];

const ENTITY_LABEL_MAP = Object.fromEntries(
  ENTITY_OPTIONS.map((item) => [item.value, item.label]),
);

function auditIconName(log) {
  const entity = log.entityType;
  if (entity === "FEE_PAYMENT") return "receipt";
  if (entity === "FEE_RATE") return "coins";
  if (entity === "APARTMENT_BILL") return "invoice";
  if (entity === "USER_ROLE") return "key";
  if (entity === "CONTRIBUTION") return "heart";
  if (actionTone(log.action) === "danger") return "alert";
  return "history";
}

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
  const activeEntity = params.get("entity") || "";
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

  const items = useMemo(() => query.data?.items || [], [query.data?.items]);
  const pulseStats = useMemo(() => {
    let creates = 0;
    let updates = 0;
    let destructive = 0;
    const byEntity = {};
    for (const log of items) {
      const tone = actionTone(log.action);
      if (tone === "positive") creates += 1;
      else if (tone === "danger") destructive += 1;
      else updates += 1;
      byEntity[log.entityType] = (byEntity[log.entityType] || 0) + 1;
    }
    return { creates, updates, destructive, byEntity };
  }, [items]);

  return (
    <section>
      <div className="page-header dom-sec">
        <div>
          <div className="page-header-title-row">
            <span className="domain-icon-box dom-sec">
              <Icon name="shield" size={20} />
            </span>
            <div>
              <h1 className="page-title">Nhật ký kiểm toán trực quan</h1>
              <p className="page-subtitle">
                Dòng thời gian biến động tài chính, cư trú và phân quyền — mỗi
                sự kiện kèm ảnh chụp trước / sau.
              </p>
            </div>
          </div>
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

      <div className="side-by-side">
        {/* Left Visual Column: Security & Entity Audit Pulse */}
        <aside className="sticky-visual-col" style={{ display: "grid", gap: "var(--space-4)" }}>
          <div className="surface-card dom-sec">
            <div className="row-actions" style={{ gap: "8px", marginBottom: "12px" }}>
              <span className="domain-icon-box dom-sec" style={{ width: 32, height: 32 }}>
                <Icon name="chart" size={16} />
              </span>
              <div>
                <h2 style={{ margin: 0 }}>Nhịp biến động trang hiện tại</h2>
                <small>{query.data?.pagination?.totalItems ?? items.length} bản ghi khớp bộ lọc</small>
              </div>
            </div>

            <div className="kpi-grid" style={{ margin: "0 0 12px" }}>
              <div className="kpi-card dom-pay" style={{ padding: "10px 12px" }}>
                <span className="kpi-label">Tạo / Thu</span>
                <strong className="kpi-value" style={{ fontSize: "1.15rem" }}>
                  {pulseStats.creates}
                </strong>
              </div>
              <div className="kpi-card dom-bill" style={{ padding: "10px 12px" }}>
                <span className="kpi-label">Cập nhật</span>
                <strong className="kpi-value" style={{ fontSize: "1.15rem" }}>
                  {pulseStats.updates}
                </strong>
              </div>
              <div className="kpi-card" style={{ padding: "10px 12px" }}>
                <span className="kpi-label">Hủy / Xóa</span>
                <strong className="kpi-value" style={{ fontSize: "1.15rem", color: "var(--tone-danger-dot)" }}>
                  {pulseStats.destructive}
                </strong>
              </div>
            </div>

            <div style={{ display: "grid", gap: "6px" }}>
              <button
                type="button"
                className={!activeEntity ? "" : "secondary"}
                style={{ justifyContent: "space-between", minHeight: 34, fontSize: "0.82rem" }}
                onClick={() => filter("entity", "")}
              >
                <span>Tất cả đối tượng nghiệp vụ</span>
                <span className="mono">{items.length}</span>
              </button>
              {ENTITY_OPTIONS.map((opt) => {
                const count = pulseStats.byEntity[opt.value] || 0;
                const isSelected = activeEntity === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={isSelected ? "" : "ghost"}
                    style={{
                      justifyContent: "space-between",
                      minHeight: 34,
                      padding: "0 10px",
                      fontSize: "0.82rem",
                      border: isSelected ? undefined : "1px solid var(--border-hairline)",
                    }}
                    onClick={() =>
                      filter("entity", isSelected ? "" : opt.value)
                    }
                  >
                    <span className="row-actions" style={{ gap: "7px" }}>
                      <Icon name={opt.icon} size={14} />
                      <span>{opt.label}</span>
                    </span>
                    <span className="mono">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Column: Filter Bar & Chronological Audit Stream */}
        <div style={{ display: "grid", gap: "var(--space-4)", minWidth: 0 }}>
          <div className="surface-card">
            <div className="filter-bar" style={{ marginBottom: 0 }}>
              <label>
                Đối tượng
                <select
                  value={activeEntity}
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
          </div>

          {query.loading ? (
            <p className="muted">Đang tải nhật ký kiểm toán…</p>
          ) : !query.data?.items.length ? (
            <div className="empty-state">
              <Icon name="shield" size={24} />
              <span>Không có bản ghi nhật ký nào phù hợp với bộ lọc hiện tại.</span>
            </div>
          ) : (
            <>
              <ol className="audit-stream" aria-label="Dòng nhật ký kiểm toán">
                {query.data.items.map((log) => {
                  const tone = actionTone(log.action);
                  const diffs = extractFeeRateDiffs(log);
                  return (
                    <li key={log.id} className="audit-stream-item">
                      <span className={`audit-stream-icon tone-${tone}`}>
                        <Icon name={auditIconName(log)} size={17} />
                      </span>
                      <div className="audit-stream-body">
                        <AuditLogCard log={log} tone={tone} diffs={diffs} />
                      </div>
                    </li>
                  );
                })}
              </ol>
              <Pager
                pagination={query.data?.pagination}
                onPage={(n) => filter("page", String(n))}
              />
              <details style={{ marginTop: "var(--space-4)" }}>
                <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                  Xem bảng chi tiết (JSON trước / sau)
                </summary>
                <AuditLogTable items={query.data.items} />
              </details>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function AuditLogCard({ log, tone, diffs }) {
  return (
    <>
      <div className="row-actions" style={{ justifyContent: "space-between", gap: 8 }}>
        <strong>{log.summary}</strong>
        <StatusBadge status={log.action} label={log.action} tone={tone} />
      </div>
      <small className="mono" style={{ marginTop: 4 }}>
        {formatDateTime(log.createdAt)} ·{" "}
        {log.actorFullName || log.actorUsername || "Hệ thống"}
        {log.actorId ? ` #${log.actorId}` : ""}
      </small>
      <div className="row-actions" style={{ marginTop: 8, gap: 8 }}>
        <StatusBadge
          status={log.entityType}
          label={ENTITY_LABEL_MAP[log.entityType] || log.entityType}
          tone="neutral"
        />
        {log.entityId != null && <small className="mono">#{log.entityId}</small>}
      </div>
      {diffs.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 6 }}>
          {diffs.map((item) => (
            <span key={item.key} className="audit-diff">
              <strong>{item.label}:</strong>
              <span className="mono">{item.before.toLocaleString("vi-VN")} đ/m²</span>
              <span>→</span>
              <span className="mono">{item.after.toLocaleString("vi-VN")} đ/m²</span>
              <span className={item.delta >= 0 ? "positive" : "danger"}>
                {item.delta >= 0 ? "+" : ""}
                {item.delta.toLocaleString("vi-VN")} đ/m²
              </span>
            </span>
          ))}
        </div>
      )}
      <details style={{ marginTop: 8 }}>
        <summary style={{ cursor: "pointer", fontSize: "0.82rem" }}>Dữ liệu trước / sau</summary>
        <pre style={{ marginTop: 8 }}>Trước: {JSON.stringify(log.beforeData ?? null, null, 2)}</pre>
        <pre>Sau: {JSON.stringify(log.afterData ?? null, null, 2)}</pre>
      </details>
    </>
  );
}

function AuditLogTable({ items }) {
  return (
    <div className="table-scroll" style={{ marginTop: 12 }}>
      <table>
        <thead>
          <tr>
            <th>Thời gian</th>
            <th>Người thực hiện</th>
            <th>Tóm tắt</th>
          </tr>
        </thead>
        <tbody>
          {items.map((log) => (
            <tr key={log.id}>
              <td className="mono">{formatDateTime(log.createdAt)}</td>
              <td>{log.actorFullName || log.actorUsername || "Hệ thống"}</td>
              <td>{log.summary}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
