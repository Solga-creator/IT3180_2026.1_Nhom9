import {
  generateBillingPeriod as runGenerateBillingPeriod,
  getBillingPeriods as fetchBillingPeriods,
  getBillNotice as fetchBillNotice,
  getPeriodBills as fetchPeriodBills,
  getUnpaidBills as fetchUnpaidBills,
} from "../../services/billingService.js";

export async function getBillingPeriods(_req, res) {
  const periods = await fetchBillingPeriods();
  return res.json({
    success: true,
    periods,
  });
}

export async function generateBillingPeriod(req, res) {
  const data = await runGenerateBillingPeriod(req.body, req.user.id);
  return res.status(201).json({
    success: true,
    ...data,
  });
}

export async function getPeriodBills(req, res) {
  const data = await fetchPeriodBills(req.params.period);
  return res.json({
    success: true,
    ...data,
  });
}

export async function getUnpaidBills(req, res) {
  const data = await fetchUnpaidBills(req.query.period);
  return res.json({
    success: true,
    ...data,
  });
}

export async function getBillNotice(req, res) {
  const data = await fetchBillNotice(req.params.billId, req.user.id);
  return res.json({
    success: true,
    ...data,
  });
}
