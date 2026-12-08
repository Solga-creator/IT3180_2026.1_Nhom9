import { pool } from "../config/database.js";
import { AppError } from "../helpers/AppError.js";
import { DOMAIN_EVENTS } from "../observers/auditLogObserver.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import {
  createApartmentBill,
  findBillById,
  listApartmentsWithHousehold,
  listBillsByPeriodCode,
  listUnpaidBills,
} from "../repositories/apartmentBillRepository.js";
import {
  createBillItem,
  listBillItemsByBillId,
  listBillItemsByBillIds,
} from "../repositories/billItemRepository.js";
import {
  createBillingPeriod,
  findBillingPeriodByCode,
  listBillingPeriods,
} from "../repositories/billingPeriodRepository.js";
import { getCurrentRates } from "../repositories/feeRateRepository.js";
import {
  createReceipt,
  findNoticeByBillId,
} from "../repositories/receiptRepository.js";
import { feeCalculationContext } from "../strategies/feeCalculationStrategy.js";
import { parseBillingPeriodInput } from "../validators/billingValidation.js";

function summarizeBills(bills) {
  return bills.reduce(
    (acc, bill) => {
      acc.totalBills += 1;
      acc.totalDue += bill.totalDue;
      acc.totalPaid += bill.totalPaid;
      acc.totalDebt += bill.debtAmount;
      if (bill.status === "PAID") acc.paidCount += 1;
      else if (bill.status === "PARTIAL") acc.partialCount += 1;
      else acc.unpaidCount += 1;
      return acc;
    },
    {
      totalBills: 0,
      paidCount: 0,
      partialCount: 0,
      unpaidCount: 0,
      totalDue: 0,
      totalPaid: 0,
      totalDebt: 0,
    },
  );
}

function attachBillItems(bills, items) {
  const itemsByBill = new Map();
  for (const item of items) {
    const list = itemsByBill.get(item.apartmentBillId) || [];
    list.push(item);
    itemsByBill.set(item.apartmentBillId, list);
  }
  return bills.map((bill) => ({
    ...bill,
    items: itemsByBill.get(bill.id) || [],
  }));
}

export async function getBillingPeriods() {
  return listBillingPeriods();
}

export async function generateBillingPeriod(input, userId) {
  const { periodCode, month, year } = parseBillingPeriodInput(input);

  const connection = await pool.getConnection();
  let periodId;
  let createdCount = 0;
  let totalExpected = 0;

  try {
    await connection.beginTransaction();

    const existingPeriod = await findBillingPeriodByCode(periodCode, connection);
    if (existingPeriod) {
      throw new AppError(409, `Bảng thu kỳ ${periodCode} đã được sinh trước đó.`);
    }

    const rates = await getCurrentRates(connection);
    const serviceRate = rates.find((r) => r.code === "SERVICE_FEE");
    const managementRate = rates.find((r) => r.code === "MANAGEMENT_FEE");
    if (!serviceRate || !managementRate) {
      throw new AppError(
        400,
        "Vui lòng chốt đầy đủ đơn giá phí dịch vụ và phí quản lý trước khi sinh bảng thu.",
      );
    }

    const apartments = await listApartmentsWithHousehold(connection);
    if (apartments.length === 0) {
      throw new AppError(
        400,
        "Chưa có căn hộ nào trong danh mục để sinh bảng thu.",
      );
    }

    periodId = await createBillingPeriod(
      {
        periodCode,
        month,
        year,
        generatedBy: userId,
      },
      connection,
    );

    const activeRates = [serviceRate, managementRate];

    for (const apt of apartments) {
      const lineItems = activeRates.map((rate) => ({
        feeTypeId: rate.feeTypeId,
        unitPrice: rate.unitPrice,
        areaSnapshot: apt.area,
        amount: feeCalculationContext.calculateFee(
          rate.code,
          apt.area,
          rate.unitPrice,
        ),
      }));

      const totalDue = lineItems.reduce((sum, item) => sum + item.amount, 0);
      totalExpected += totalDue;

      const billId = await createApartmentBill(
        {
          billingPeriodId: periodId,
          apartmentId: apt.apartmentId,
          householdId: apt.householdId,
          areaSnapshot: apt.area,
          totalDue,
          totalPaid: 0,
          debtAmount: totalDue,
          status: "UNPAID",
        },
        connection,
      );

      for (const item of lineItems) {
        await createBillItem(
          {
            apartmentBillId: billId,
            ...item,
          },
          connection,
        );
      }
      createdCount += 1;
    }

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    if (err.code === "ER_DUP_ENTRY") {
      throw new AppError(409, `Bảng thu kỳ ${periodCode} đã được sinh trước đó.`);
    }
    throw err;
  } finally {
    connection.release();
  }

  await domainEventBus.publish(DOMAIN_EVENTS.BILLING_PERIOD_GENERATED, {
    actorId: userId,
    action: "CREATE",
    entityType: "BILLING_PERIOD",
    entityId: periodId,
    newValues: {
      periodCode,
      billCount: createdCount,
      totalExpected,
    },
  });

  return getPeriodBills(periodCode);
}

export async function getPeriodBills(periodCodeInput) {
  const { periodCode } = parseBillingPeriodInput(periodCodeInput);
  const period = await findBillingPeriodByCode(periodCode);
  if (!period) {
    return {
      period: null,
      periodCode,
      summary: summarizeBills([]),
      bills: [],
    };
  }

  const rawBills = await listBillsByPeriodCode(periodCode);
  const items = await listBillItemsByBillIds(rawBills.map((b) => b.id));
  const bills = attachBillItems(rawBills, items);

  return {
    period,
    periodCode,
    summary: summarizeBills(bills),
    bills,
  };
}

export async function getUnpaidBills(periodCodeInput = "") {
  let periodCode = null;
  if (String(periodCodeInput || "").trim()) {
    periodCode = parseBillingPeriodInput(periodCodeInput).periodCode;
  }
  const rawBills = await listUnpaidBills(periodCode);
  const items = await listBillItemsByBillIds(rawBills.map((b) => b.id));
  const bills = attachBillItems(rawBills, items);

  return {
    periodCode,
    summary: summarizeBills(bills),
    bills,
  };
}

export async function getBillNotice(billIdInput, userId) {
  const billId = Number(billIdInput);
  if (!Number.isInteger(billId) || billId <= 0) {
    throw new AppError(400, "Mã hóa đơn không hợp lệ.");
  }

  const bill = await findBillById(billId);
  if (!bill) {
    throw new AppError(404, "Không tìm thấy hóa đơn căn hộ.");
  }

  const items = await listBillItemsByBillId(billId);
  let notice = await findNoticeByBillId(billId);
  if (!notice) {
    const cleanPeriod = String(bill.periodCode || "").replace("-", "");
    const receiptNumber = `TB-${cleanPeriod}-${bill.roomNumber}-${bill.id}`;
    try {
      notice = await createReceipt({
        receiptNumber,
        docType: "NOTICE",
        apartmentBillId: bill.id,
        feePaymentId: null,
        issuedBy: userId,
      });
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        notice = await findNoticeByBillId(billId);
      } else {
        throw err;
      }
    }
  }

  return {
    bill,
    items,
    notice,
  };
}
