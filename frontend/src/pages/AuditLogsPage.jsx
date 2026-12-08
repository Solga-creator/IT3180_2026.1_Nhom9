import { useFinancialQuery } from "../hooks/useFinancialQuery.js";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { formatDateTime } from "../utils/format.js";
import { Feedback, Pager } from "../components/billing/FinancialUI.jsx";
export default function AuditLogsPage() {
  const [params, setParams] = useSearchParams(),
    [refresh, setRefresh] = useState(0),
    query = useFinancialQuery("/api/audit-logs?" + params.toString(), refresh);
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  }
  return (
    <section>
      <h1>Nhật ký kiểm toán</h1>
      <Feedback error={query.error} />
      <div className="filter-bar">
        <label>
          Đối tượng
          <select
            value={params.get("entity") || ""}
            onChange={(e) => filter("entity", e.target.value)}
          >
            <option value="">Tất cả</option>
            {[
              "FEE_RATE",
              "APARTMENT_BILL",
              "FEE_PAYMENT",
              "CONTRIBUTION",
              "CAMPAIGN",
              "RESIDENT",
              "RESIDENCY_EVENT",
              "USER_ROLE",
            ].map((v) => (
              <option key={v}>{v}</option>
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
            value={params.get("actorId") || ""}
            onChange={(e) => filter("actorId", e.target.value)}
          />
        </label>
        <button onClick={() => setRefresh((v) => v + 1)}>Tải lại</button>
      </div>
      {query.loading ? (
        <p>Đang tải…</p>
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
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((log) => (
                  <tr key={log.id}>
                    <td>{formatDateTime(log.createdAt)}</td>
                    <td>
                      {log.actorFullName || log.actorUsername || "Hệ thống"}
                    </td>
                    <td>
                      {log.summary}
                      <small>{log.action}</small>
                    </td>
                    <td>
                      {log.entityType} #{log.entityId}
                    </td>
                    <td>
                      <details>
                        <summary>Xem thay đổi</summary>
                        {log.reason && <p>Lý do: {log.reason}</p>}
                        <pre>
                          Trước: {JSON.stringify(log.beforeData, null, 2)}
                        </pre>
                        <pre>Sau: {JSON.stringify(log.afterData, null, 2)}</pre>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!query.data?.items.length && <p>Không có nhật ký phù hợp.</p>}
          <Pager
            pagination={query.data?.pagination}
            onPage={(n) => filter("page", String(n))}
          />
        </>
      )}
    </section>
  );
}
