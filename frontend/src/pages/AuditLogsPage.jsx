import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { formatDateTime, formatRole } from "../utils/format.js";

const ENTITY_OPTIONS = [
  { value: "", label: "Tất cả đối tượng" },
  { value: "RESIDENT", label: "Nhân khẩu (RESIDENT)" },
  { value: "RESIDENCY_EVENT", label: "Biến động cư trú (RESIDENCY_EVENT)" },
  { value: "FEE_RATE", label: "Đơn giá phí (FEE_RATE)" },
  { value: "BILLING_PERIOD", label: "Kỳ thu (BILLING_PERIOD)" },
  { value: "FEE_PAYMENT", label: "Thu phí bắt buộc (FEE_PAYMENT)" },
  { value: "CAMPAIGN", label: "Quỹ tự nguyện (CAMPAIGN)" },
  { value: "CONTRIBUTION", label: "Ủng hộ tự nguyện (CONTRIBUTION)" },
  { value: "ACCOUNT_ROLE", label: "Phân quyền tài khoản (ACCOUNT_ROLE)" },
];

const ACTION_OPTIONS = [
  { value: "", label: "Tất cả hành động" },
  { value: "CREATE", label: "CREATE" },
  { value: "UPDATE", label: "UPDATE" },
  { value: "PAYMENT", label: "PAYMENT" },
  { value: "DELETE", label: "DELETE" },
];

export default function AuditLogsPage() {
  const [entity, setEntity] = useState("");
  const [action, setAction] = useState("");
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadLogs(nextEntity = entity, nextAction = action) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (nextEntity) params.set("entity", nextEntity);
      if (nextAction) params.set("action", nextAction);
      const suffix = params.size ? `?${params.toString()}` : "";
      const data = await api(`/api/audit-logs${suffix}`);
      setLogs(data.logs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    api("/api/audit-logs")
      .then((data) => {
        if (active) setLogs(data.logs || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section>
      <h1>Nhật ký kiểm toán hệ thống (US-019)</h1>
      <p className="hint">
        Theo dõi toàn bộ thao tác hồ sơ cư dân, thay đổi đơn giá, sinh bảng thu, giao dịch thu tiền và phân quyền tài khoản.
      </p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="filter-bar">
        <label>
          Loại đối tượng
          <select
            value={entity}
            onChange={(e) => {
              const next = e.target.value;
              setEntity(next);
              loadLogs(next, action);
            }}
          >
            {ENTITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Hành động
          <select
            value={action}
            onChange={(e) => {
              const next = e.target.value;
              setAction(next);
              loadLogs(entity, next);
            }}
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <p className="muted">Đang tải nhật ký…</p>
      ) : logs.length === 0 ? (
        <p className="muted">Chưa có bản ghi nhật ký phù hợp.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Người thực hiện</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>ID</th>
                <th>Chi tiết thay đổi</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="muted">{formatDateTime(log.createdAt)}</td>
                  <td>
                    {log.actorFullName || log.actorUsername || "Hệ thống"}
                    {log.actorRole && (
                      <div className="hint">{formatRole(log.actorRole)}</div>
                    )}
                  </td>
                  <td><span className="badge badge-info">{log.action}</span></td>
                  <td>{log.entityType}</td>
                  <td>{log.entityId ?? "—"}</td>
                  <td>
                    {log.newValues && (
                      <div className="hint">
                        Mới: <code>{JSON.stringify(log.newValues)}</code>
                      </div>
                    )}
                    {log.oldValues && (
                      <div className="hint">
                        Cũ: <code>{JSON.stringify(log.oldValues)}</code>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
