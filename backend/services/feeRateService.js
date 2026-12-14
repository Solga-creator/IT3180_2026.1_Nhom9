import { paginated } from "../repositories/billingRepository.js";
import { AppError } from "../helpers/AppError.js";
import { getBusinessDate } from "../../shared/businessDate.mjs";
import {
  allow,
  money,
  date,
  text,
  transaction,
  rowToCamel,
} from "../helpers/financial.js";
import {
  one,
  recordAuditInTransaction,
} from "../repositories/billingRepository.js";

export async function getFeeRates(query = {}, actor) {
  allow(actor);
  const pageResult = await paginated(
    "SELECT * FROM fee_rate_configs ORDER BY effective_from DESC,id DESC",
    [],
    query,
  );
  const currentRate = rowToCamel(
    await one(
      "SELECT *,DATE_FORMAT(effective_from,'%Y-%m-%d') effective_from FROM fee_rate_configs WHERE effective_from<=? ORDER BY effective_from DESC,id DESC LIMIT 1",
      [getBusinessDate()],
    ),
  );
  return { ...pageResult, currentRate };
}

export async function findRateForPeriod(p, c, lock = Boolean(c)) {
  return rowToCamel(
    await one(
      `SELECT *,DATE_FORMAT(effective_from,'%Y-%m-%d') effective_from FROM fee_rate_configs WHERE effective_from<=? ORDER BY effective_from DESC,id DESC LIMIT 1${lock ? " FOR UPDATE" : ""}`,
      [p + "-01"],
      c,
    ),
  );
}
export async function updateFeeRates(input, actor) {
  allow(actor, ["ADMIN", "ACCOUNTANT"]);
  const s = money(input?.serviceUnitPrice),
    m = money(input?.managementUnitPrice),
    effectiveFrom = date(input?.effectiveFrom),
    note = text(input?.note, "Ghi chú");
  if (s < 2500 || s > 16500 || m < 7000 || m > 9999999999)
    throw new AppError(
      400,
      "Phí dịch vụ 2.500–16.500 đ/m², phí quản lý từ 7.000 đ/m².",
    );
  return transaction(async (c) => {
    const previousRate = rowToCamel(
      await one(
        "SELECT *,DATE_FORMAT(effective_from,'%Y-%m-%d') effective_from FROM fee_rate_configs ORDER BY effective_from DESC,id DESC LIMIT 1",
        [],
        c,
      ),
    );
    const [result] = await c.query(
      `INSERT INTO fee_rate_configs(service_unit_price,management_unit_price,effective_from,note,updated_by) VALUES(?,?,?,?,?)`,
      [s, m, effectiveFrom, note, actor.id],
    );
    const rateConfig = rowToCamel(
      await one(
        `SELECT *,DATE_FORMAT(effective_from,'%Y-%m-%d') effective_from FROM fee_rate_configs WHERE id=?`,
        [result.insertId],
        c,
      ),
    );
    await recordAuditInTransaction(c, {
      actorId: actor.id,
      action: "UPDATE",
      entityType: "FEE_RATE",
      entityId: rateConfig.id,
      beforeData: previousRate,
      afterData: rateConfig,
      summary: "Chốt phiên bản đơn giá",
    });
    return { rateConfig };
  });
}
