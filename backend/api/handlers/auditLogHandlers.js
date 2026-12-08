import { getAuditLogs as fetchAuditLogs } from "../../services/auditLogService.js";

export async function getAuditLogs(req, res) {
  const logs = await fetchAuditLogs(req.query);
  return res.json({
    success: true,
    logs,
  });
}
