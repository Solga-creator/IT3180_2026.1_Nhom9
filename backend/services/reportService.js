import ExcelJS from "exceljs";
import { listVoluntarySummaryByPeriod } from "../repositories/contributionRepository.js";
import { listMandatorySummaryByPeriod } from "../repositories/feePaymentRepository.js";
import { collectionReportStrategies } from "../strategies/collectionReportExportStrategy.js";
import { parseBillingPeriodInput } from "../validators/billingValidation.js";

export async function getCollectionSummary(periodCodeInput = "") {
  let periodCode = null;
  if (String(periodCodeInput || "").trim()) {
    periodCode = parseBillingPeriodInput(periodCodeInput).periodCode;
  }

  const [mandatory, voluntary] = await Promise.all([
    listMandatorySummaryByPeriod(periodCode),
    listVoluntarySummaryByPeriod(periodCode),
  ]);

  return {
    periodCode,
    mandatory,
    voluntary,
    totals: {
      mandatoryCollected: mandatory.totalCollected,
      voluntaryCollected: voluntary.totalCollected,
      grandTotal: mandatory.totalCollected + voluntary.totalCollected,
    },
  };
}

export async function exportCollectionReport(periodCodeInput = "") {
  const summary = await getCollectionSummary(periodCodeInput);
  const workbook = new ExcelJS.Workbook();

  collectionReportStrategies.MANDATORY.buildSheet(workbook, summary.mandatory);
  collectionReportStrategies.VOLUNTARY.buildSheet(workbook, summary.voluntary);

  const overviewSheet = workbook.addWorksheet("Tổng hợp thu");
  overviewSheet.columns = [
    { header: "Khoản mục", key: "label", width: 34 },
    { header: "Kỳ báo cáo", key: "period", width: 16 },
    { header: "Tổng số đã thu (VNĐ)", key: "amount", width: 24 },
  ];
  overviewSheet.addRow({
    label: "Tổng thu phí bắt buộc (Dịch vụ + Quản lý)",
    period: summary.periodCode || "Tất cả",
    amount: summary.totals.mandatoryCollected,
  });
  overviewSheet.addRow({
    label: "Tổng thu quỹ đóng góp tự nguyện",
    period: summary.periodCode || "Tất cả",
    amount: summary.totals.voluntaryCollected,
  });
  const totalRow = overviewSheet.addRow({
    label: "Tổng cộng toàn bộ đã thu",
    period: summary.periodCode || "Tất cả",
    amount: summary.totals.grandTotal,
  });
  totalRow.font = { bold: true };
  overviewSheet.getColumn("amount").numFmt = "#,##0";
  overviewSheet.getRow(1).font = { bold: true };

  return workbook.xlsx.writeBuffer();
}
