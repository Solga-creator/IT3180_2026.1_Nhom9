import { sanitizeExcelCell } from "../helpers/financial.js";

/**
 * Base Strategy Pattern cho bài toán xuất báo cáo tổng hợp thu phí (US-014).
 */
export class CollectionReportExportStrategy {
  buildSheet(_workbook, _summary) {
    throw new Error(
      "Method buildSheet() must be implemented by concrete strategy",
    );
  }
}

export class MandatoryFeeSummaryStrategy extends CollectionReportExportStrategy {
  buildSheet(workbook, summary) {
    const sheet = workbook.addWorksheet("Phí bắt buộc");
    sheet.columns = [
      { header: "STT", key: "stt", width: 8 },
      { header: "Mã loại phí", key: "feeCode", width: 20 },
      { header: "Tên loại phí", key: "feeName", width: 32 },
      { header: "Số hóa đơn có thu", key: "billCount", width: 20 },
      { header: "Tổng đã thu (VNĐ)", key: "collectedAmount", width: 22 },
    ];

    const items = summary?.items || [];
    items.forEach((item, index) => {
      sheet.addRow({
        stt: index + 1,
        feeCode: sanitizeExcelCell(item.feeCode || ""),
        feeName: sanitizeExcelCell(item.feeName || ""),
        billCount: Number(item.billCount || 0),
        collectedAmount: Number(item.collectedAmount || 0),
      });
    });

    const totalRow = sheet.addRow({
      stt: "",
      feeCode: "",
      feeName: "Tổng cộng phí bắt buộc",
      billCount: "",
      collectedAmount: Number(summary?.totalCollected || 0),
    });
    totalRow.font = { bold: true };

    sheet.getColumn("collectedAmount").numFmt = "#,##0";
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    return sheet;
  }
}

export class VoluntaryFundSummaryStrategy extends CollectionReportExportStrategy {
  buildSheet(workbook, summary) {
    const sheet = workbook.addWorksheet("Quỹ tự nguyện");
    sheet.columns = [
      { header: "STT", key: "stt", width: 8 },
      { header: "Mã quỹ", key: "fundCode", width: 20 },
      { header: "Tên đợt đóng góp", key: "campaignName", width: 36 },
      { header: "Số lượt ủng hộ", key: "contributionCount", width: 18 },
      { header: "Tổng ủng hộ (VNĐ)", key: "collectedAmount", width: 22 },
    ];

    const items = summary?.items || [];
    items.forEach((item, index) => {
      sheet.addRow({
        stt: index + 1,
        fundCode: sanitizeExcelCell(item.fundCode || ""),
        campaignName: sanitizeExcelCell(item.campaignName || ""),
        contributionCount: Number(item.contributionCount || 0),
        collectedAmount: Number(item.collectedAmount || 0),
      });
    });

    const totalRow = sheet.addRow({
      stt: "",
      fundCode: "",
      campaignName: "Tổng cộng quỹ tự nguyện",
      contributionCount: "",
      collectedAmount: Number(summary?.totalCollected || 0),
    });
    totalRow.font = { bold: true };

    sheet.getColumn("collectedAmount").numFmt = "#,##0";
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    return sheet;
  }
}

export const collectionReportStrategies = Object.freeze({
  MANDATORY: new MandatoryFeeSummaryStrategy(),
  VOLUNTARY: new VoluntaryFundSummaryStrategy(),
});
