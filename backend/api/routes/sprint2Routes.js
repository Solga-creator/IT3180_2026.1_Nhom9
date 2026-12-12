import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.js";
import { getFeeRates, updateFeeRates } from "../../services/feeRateService.js";
import {
  previewBills,
  generateBillingPeriod,
  cancelBill,
  replaceBill,
  getBillNotice,
  getNotices,
} from "../../services/billingService.js";
import { getBillingSummary } from "../../services/billingQueryService.js";
import {
  recordFeePayment,
  voidPayment,
  getPaymentReceipt,
  getApartmentPaymentHistory,
} from "../../services/paymentService.js";
import {
  getCampaigns,
  createCampaign,
  changeCampaignStatus,
} from "../../services/campaignService.js";
import {
  getContributions,
  recordContribution,
  voidContribution,
  getContributionReceipt,
} from "../../services/contributionService.js";
import {
  getCollectionSummary,
  exportCollectionReport,
} from "../../services/reportService.js";
import {
  getResidentBills,
  getResidentBillReceipts,
  getResidentContributions,
} from "../../services/residentBillingService.js";
import { getAuditLogs } from "../../services/auditLogService.js";
import { allow } from "../../helpers/financial.js";

const router = Router();
router.use(requireAuth);
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
// Services enforce their own actor permissions, including reads and replay branches.
const json =
  (run, status = 200) =>
  async (req, res) => {
    const result = await run(req);
    res
      .status(result?.replayed ? 200 : status)
      .json({ success: true, ...result });
  };
router.get(
  "/fees/rates",
  json((r) => getFeeRates(r.query, r.user)),
);
router.put(
  "/fees/rates",
  json((r) => updateFeeRates(r.body, r.user)),
);
router.post(
  "/billing-periods/preview",
  json((r) => previewBills(r.body, r.user)),
);
router.post(
  "/billing-periods/generate",
  json((r) => generateBillingPeriod(r.body, r.user), 201),
);
router.get(
  "/billing-periods/:period/bills",
  json((r) => getBillingSummary(r.params.period, r.query, r.user)),
);
router.get(
  "/billing-periods/:period/notices",
  json((r) => getNotices(r.params.period, r.query.billIds, r.user)),
);
router.get(
  "/bills/unpaid",
  json((r) =>
    getBillingSummary(r.query.period, { ...r.query, unpaidOnly: true }, r.user),
  ),
);
router.get(
  "/bills/:billId/receipts",
  json((r) => {
    allow(r.user);
    return getResidentBillReceipts(r.params.billId, r.user, r.query);
  }),
);
router.get(
  "/bills/:billId/notice",
  json((r) => {
    allow(r.user);
    return getBillNotice(r.params.billId, r.user);
  }),
);
router.post(
  "/bills/:billId/cancel",
  json((r) => cancelBill(r.params.billId, r.body, r.user)),
);
router.post(
  "/bills/:billId/replace",
  json((r) => replaceBill(r.params.billId, r.body, r.user), 201),
);
router.post(
  "/payments",
  json((r) => recordFeePayment(r.body, r.user), 201),
);
router.post(
  "/payments/:id/void",
  json((r) => voidPayment(r.params.id, r.body, r.user)),
);
router.get(
  "/payments/:id/receipt",
  json((r) => {
    allow(r.user);
    return getPaymentReceipt(r.params.id, r.user);
  }),
);
router.get(
  "/apartments/:id/payments",
  json((r) => getApartmentPaymentHistory(r.params.id, r.user, r.query)),
);
router.get(
  "/campaigns",
  json((r) => getCampaigns(r.query, r.user)),
);
router.post(
  "/campaigns",
  json((r) => createCampaign(r.body, r.user), 201),
);
router.patch(
  "/campaigns/:id/status",
  json((r) => changeCampaignStatus(r.params.id, r.body?.status, r.user)),
);
router.get(
  "/campaigns/:id/contributions",
  json((r) =>
    getContributions({ ...r.query, campaignId: r.params.id }, r.user),
  ),
);
router.get(
  "/contributions",
  json((r) => getContributions(r.query, r.user)),
);
router.post(
  "/contributions",
  json((r) => recordContribution(r.body, r.user), 201),
);
router.post(
  "/contributions/:id/void",
  json((r) => voidContribution(r.params.id, r.body, r.user)),
);
router.get(
  "/contributions/:id/receipt",
  json((r) => {
    allow(r.user);
    return getContributionReceipt(r.params.id, r.user);
  }),
);
router.get(
  "/reports/collections",
  json((r) => getCollectionSummary(r.query, r.user)),
);
router.get("/reports/collections/export", async (req, res) => {
  const buffer = await exportCollectionReport(req.query, req.user);
  res
    .set({
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="bao-cao-thu-phi.xlsx"',
      "Cache-Control": "no-store",
    })
    .send(Buffer.from(buffer));
});
router.get(
  "/audit-logs",
  json((r) => getAuditLogs(r.query, r.user)),
);
router.get(
  "/me/bills",
  json((r) => {
    allow(r.user, ["RESIDENT"]);
    return getResidentBills(r.user, r.query);
  }),
);
router.get(
  "/me/bills/:billId/notice",
  json((r) => {
    allow(r.user, ["RESIDENT"]);
    return getBillNotice(r.params.billId, r.user);
  }),
);
router.get(
  "/me/bills/:billId/receipts",
  json((r) => {
    allow(r.user, ["RESIDENT"]);
    return getResidentBillReceipts(r.params.billId, r.user, r.query);
  }),
);
router.get(
  "/me/payments/:id/receipt",
  json((r) => {
    allow(r.user, ["RESIDENT"]);
    return getPaymentReceipt(r.params.id, r.user);
  }),
);
router.get(
  "/me/contributions",
  json((r) => {
    allow(r.user, ["RESIDENT"]);
    return getResidentContributions(r.user, r.query);
  }),
);
router.get(
  "/me/contributions/:id/receipt",
  json((r) => {
    allow(r.user, ["RESIDENT"]);
    return getContributionReceipt(r.params.id, r.user);
  }),
);
export default router;
