import {
  getFeeRates as fetchFeeRates,
  updateFeeRates as saveFeeRates,
} from "../../services/feeRateService.js";

export async function getFeeRates(_req, res) {
  const data = await fetchFeeRates();
  return res.json({
    success: true,
    ...data,
  });
}

export async function updateFeeRates(req, res) {
  const data = await saveFeeRates(req.body, req.user.id);
  return res.json({
    success: true,
    ...data,
  });
}
