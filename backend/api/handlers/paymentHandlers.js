import {
  getApartmentPaymentHistory as fetchApartmentHistory,
  recordFeePayment,
} from "../../services/paymentService.js";

export async function recordPayment(req, res) {
  const result = await recordFeePayment(req.body, req.user.id);
  return res.status(201).json({
    success: true,
    ...result,
  });
}

export async function getApartmentPaymentHistory(req, res) {
  const data = await fetchApartmentHistory(req.params.id);
  return res.json({
    success: true,
    ...data,
  });
}
