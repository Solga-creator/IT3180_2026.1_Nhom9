import {
  exportCollectionReport as buildCollectionExcel,
  getCollectionSummary as fetchCollectionSummary,
} from "../../services/reportService.js";

export async function getCollectionSummary(req, res) {
  const summary = await fetchCollectionSummary(req.query.period);
  return res.json({
    success: true,
    ...summary,
  });
}

export async function exportCollectionReport(req, res) {
  const buffer = await buildCollectionExcel(req.query.period);
  const suffix = req.query.period ? `-${req.query.period}` : "";
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="bao-cao-thu-phi${suffix}.xlsx"`,
  );
  res.setHeader("Cache-Control", "no-store");
  return res.send(Buffer.from(buffer));
}
