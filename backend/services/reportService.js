import ExcelJS from "exceljs";
import { AppError } from "../helpers/AppError.js";
import {
  allow,
  id,
  period,
  currentPeriod,
  monthRangeVn,
  escapeLike,
  sanitizeExcelCell,
} from "../helpers/financial.js";
import { one, rows } from "../repositories/billingRepository.js";
import { billFilters } from "./billingQueryService.js";
import { collectionReportStrategies } from "../strategies/collectionReportExportStrategy.js";

export async function getCollectionSummary(query = {}, actor) {
  allow(actor);
  const mode = query.mode ?? "period";
  if (!["period", "collection_month"].includes(mode))
    throw new AppError(
      400,
      "Chọn báo cáo theo kỳ hóa đơn hoặc tháng thực thu.",
    );
  if (
    (mode === "period" && query.month) ||
    (mode === "collection_month" && query.period)
  )
    throw new AppError(400, "Không trộn kỳ hóa đơn và tháng thực thu.");
  const p = period(
      (mode === "period" ? query.period : query.month) || currentPeriod(),
    ),
    range = monthRangeVn(p),
    f = billFilters(query);
  if (query.apartmentId && query.householdId) {
    const h = await one("SELECT apartment_id FROM households WHERE id=?", [
      id(query.householdId),
    ]);
    if (!h || Number(h.apartment_id) !== id(query.apartmentId))
      throw new AppError(400, "Hộ không thuộc căn hộ đã chọn.");
  }
  const conditions = [
      `fp.status='VALID'`,
      `b.lifecycle_status='ISSUED'`,
      ...f.where,
    ],
    params = [...f.params];
  if (mode === "period") {
    conditions.push("b.period_code=?");
    params.push(p);
  } else {
    conditions.push("fp.paid_at>=? AND fp.paid_at<?");
    params.push(...range);
  }
  const [mandatory] = await rows(
    `SELECT COALESCE(SUM(fp.service_paid_amount),0) s,
            COALESCE(SUM(fp.management_paid_amount),0) m,
            COUNT(DISTINCT CASE WHEN fp.service_paid_amount > 0 THEN fp.apartment_bill_id END) s_n,
            COUNT(DISTINCT CASE WHEN fp.management_paid_amount > 0 THEN fp.apartment_bill_id END) m_n
     FROM fee_payments fp JOIN apartment_bills b ON b.id=fp.apartment_bill_id WHERE ${conditions.join(" AND ")}`,
    params,
  );
  const vWhere = [
      `v.status='VALID'`,
      "v.contributed_at>=?",
      "v.contributed_at<?",
    ],
    vParams = [...range];
  for (const [field, column] of [
    ["apartmentId", "apartment_id"],
    ["householdId", "household_id"],
  ])
    if (query[field]) {
      vWhere.push(`v.${column}=?`);
      vParams.push(Number(query[field]));
    }
  if (query.search) {
    const escapedSearch = escapeLike(query.search.trim());
    vWhere.push(
      "(v.room_number_snapshot LIKE ? OR v.payer_name_snapshot LIKE ?)",
    );
    vParams.push(`%${escapedSearch}%`, `%${escapedSearch}%`);
  }
  const voluntaryRows = await rows(
    `SELECT campaign_id,fund_code_snapshot,campaign_name_snapshot,COUNT(*) n,SUM(amount) amount FROM voluntary_contributions v WHERE ${vWhere.join(" AND ")} GROUP BY campaign_id,fund_code_snapshot,campaign_name_snapshot ORDER BY campaign_id`,
    vParams,
  );
  const mandatorySummary = {
    items: [
      {
        feeCode: "SERVICE_FEE",
        feeName: "Phí dịch vụ",
        billCount: Number(mandatory.s_n ?? mandatory.n ?? 0),
        collectedAmount: Number(mandatory.s),
      },
      {
        feeCode: "MANAGEMENT_FEE",
        feeName: "Phí quản lý",
        billCount: Number(mandatory.m_n ?? 0),
        collectedAmount: Number(mandatory.m),
      },
    ],
    totalCollected: Number(mandatory.s) + Number(mandatory.m),
  };
  const voluntary = {
    items: voluntaryRows.map((r) => ({
      campaignId: r.campaign_id,
      fundCode: r.fund_code_snapshot,
      campaignName: r.campaign_name_snapshot,
      contributionCount: Number(r.n),
      collectedAmount: Number(r.amount),
    })),
    totalCollected: voluntaryRows.reduce((a, r) => a + Number(r.amount), 0),
  };
  return {
    mode,
    period: mode === "period" ? p : undefined,
    month: mode === "collection_month" ? p : undefined,
    generatedAt: new Date().toISOString(),
    mandatory: mandatorySummary,
    voluntary,
    scope:
      "Quỹ theo tháng thực thu VN; không áp dụng trạng thái hóa đơn cho quỹ.",
    totals: {
      mandatoryCollected: mandatorySummary.totalCollected,
      voluntaryCollected: voluntary.totalCollected,
      grandTotal: mandatorySummary.totalCollected + voluntary.totalCollected,
    },
  };
}
export async function exportCollectionReport(query, actor) {
  const summary = await getCollectionSummary(query, actor),
    workbook = new ExcelJS.Workbook();
  collectionReportStrategies.MANDATORY.buildSheet(workbook, summary.mandatory);
  collectionReportStrategies.VOLUNTARY.buildSheet(workbook, summary.voluntary);
  const sheet = workbook.addWorksheet("Tổng hợp thu");
  sheet.columns = [
    { header: "Khoản mục", key: "label", width: 65 },
    { header: "Số tiền (VNĐ)", key: "amount", width: 24 },
  ];
  sheet.addRow({
    label:
      summary.mode === "period"
        ? `Kỳ hóa đơn ${summary.period}`
        : `Tháng thực thu VN ${summary.month}`,
  });
  sheet.addRow({ label: summary.scope });
  sheet.addRow({
    label: "Phí bắt buộc",
    amount: summary.totals.mandatoryCollected,
  });
  sheet.addRow({
    label: "Quỹ tự nguyện",
    amount: summary.totals.voluntaryCollected,
  });
  const grandTotalRow = sheet.addRow({
    label: "Tổng cộng",
    amount: summary.totals.grandTotal,
  });
  grandTotalRow.font = { bold: true };
  sheet.addRow({
    label: `Thời điểm xuất: ${new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      dateStyle: "short",
      timeStyle: "medium",
    }).format(new Date(summary.generatedAt))}`,
  });
  const filterParts = [];
  if (query?.apartmentId) filterParts.push(`Căn hộ ID=${query.apartmentId}`);
  if (query?.householdId) filterParts.push(`Hộ ID=${query.householdId}`);
  if (query?.status) filterParts.push(`Trạng thái HĐ=${query.status}`);
  if (query?.unpaidOnly === true || query?.unpaidOnly === "true")
    filterParts.push("Chỉ hóa đơn còn nợ");
  if (query?.search && String(query.search).trim())
    filterParts.push(`Từ khóa="${String(query.search).trim()}"`);
  if (filterParts.length > 0) {
    sheet.addRow({
      label: sanitizeExcelCell(`Bộ lọc áp dụng: ${filterParts.join("; ")}`),
    });
  }
  sheet.getColumn("amount").numFmt = "#,##0";
  sheet.getRow(1).font = { bold: true };
  return workbook.xlsx.writeBuffer();
}
