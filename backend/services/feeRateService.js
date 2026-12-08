import { pool } from "../config/database.js";
import { AppError } from "../helpers/AppError.js";
import { DOMAIN_EVENTS } from "../observers/auditLogObserver.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import {
  createRateConfig,
  getCurrentRates,
  listRateHistory,
} from "../repositories/feeRateRepository.js";
import { findFeeTypeByCode, listFeeTypes } from "../repositories/feeTypeRepository.js";
import { validateFeeRatesInput } from "../validators/feeValidation.js";

export async function getFeeRates() {
  const [feeTypes, currentRates, history] = await Promise.all([
    listFeeTypes(),
    getCurrentRates(),
    listRateHistory(),
  ]);

  const byCode = new Map(currentRates.map((rate) => [rate.code, rate]));

  return {
    feeTypes,
    current: {
      SERVICE_FEE: byCode.get("SERVICE_FEE") || null,
      MANAGEMENT_FEE: byCode.get("MANAGEMENT_FEE") || null,
    },
    history,
  };
}

export async function updateFeeRates(input, userId) {
  const error = validateFeeRatesInput(input);
  if (error) {
    throw new AppError(400, error);
  }

  const serviceFee = Number(input.serviceFee);
  const managementFee = Number(input.managementFee);
  const effectiveFrom = String(
    input?.effectiveFrom || new Date().toISOString().slice(0, 10),
  ).trim();

  const previous = await getCurrentRates();
  const prevByCode = new Map(previous.map((item) => [item.code, item.unitPrice]));

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const serviceType = await findFeeTypeByCode("SERVICE_FEE", connection);
    const managementType = await findFeeTypeByCode("MANAGEMENT_FEE", connection);
    if (!serviceType || !managementType) {
      throw new AppError(500, "Thiếu danh mục loại phí bắt buộc.");
    }

    await createRateConfig(
      {
        feeTypeId: serviceType.id,
        unitPrice: serviceFee,
        effectiveFrom,
        updatedBy: userId,
      },
      connection,
    );

    await createRateConfig(
      {
        feeTypeId: managementType.id,
        unitPrice: managementFee,
        effectiveFrom,
        updatedBy: userId,
      },
      connection,
    );

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  await domainEventBus.publish(DOMAIN_EVENTS.FEE_RATE_UPDATED, {
    actorId: userId,
    action: "UPDATE",
    entityType: "FEE_RATE",
    oldValues: {
      serviceFee: prevByCode.get("SERVICE_FEE") ?? null,
      managementFee: prevByCode.get("MANAGEMENT_FEE") ?? null,
    },
    newValues: {
      serviceFee,
      managementFee,
      effectiveFrom,
    },
  });

  return getFeeRates();
}
