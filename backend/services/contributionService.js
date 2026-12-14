import { paginated } from "../repositories/billingRepository.js";
import { AppError } from "../helpers/AppError.js";
import {
  allow,
  id,
  money,
  method,
  text,
  key,
  fingerprint,
  receiptNumber,
  transaction,
  rowToCamel,
  today,
} from "../helpers/financial.js";
import {
  one,
  rows,
  recordAuditInTransaction,
} from "../repositories/billingRepository.js";
import { resolveEffectiveResidencyStatus } from "../repositories/residentRepository.js";
import {
  checkDocumentAccess,
  residentHousehold,
} from "./residentBillingService.js";
export async function getContributions(query = {}, actor) {
  allow(actor);
  const params = [],
    filter = query.campaignId ? "WHERE campaign_id=?" : "";
  if (filter) params.push(id(query.campaignId));
  const result = await paginated(
    `SELECT * FROM voluntary_contributions ${filter} ORDER BY contributed_at DESC,id DESC`,
    params,
    query,
  );
  const total = await one(
    `SELECT COALESCE(SUM(CASE WHEN status='VALID' THEN amount ELSE 0 END),0) n FROM voluntary_contributions ${filter}`,
    params,
  );
  return { ...result, totals: { totalContributed: Number(total.n) } };
}

export async function getContributionReceipt(contributionId, actor) {
  const numericId = id(contributionId);
  const residentHhId =
    actor?.role === "RESIDENT" ? await residentHousehold(actor) : null;
  const contribution = rowToCamel(
    await one("SELECT * FROM voluntary_contributions WHERE id=?", [numericId]),
  );
  if (!contribution) throw new AppError(404, "Không tìm thấy biên nhận.");
  if (residentHhId !== null) {
    if (residentHhId !== Number(contribution.householdId))
      throw new AppError(404, "Không tìm thấy chứng từ.");
  } else {
    await checkDocumentAccess(actor, contribution.householdId);
  }
  return {
    receipt: {
      contribution,
      voided: contribution.status === "VOIDED",
      generatedAt: new Date().toISOString(),
    },
  };
}
export async function recordContribution(input, actor) {
  allow(actor, ["ADMIN", "BQT", "TREASURER"]);
  const campaignId = id(input?.campaignId),
    apartmentId = id(input?.apartmentId),
    householdId =
      input?.householdId !== undefined &&
      input?.householdId !== null &&
      input?.householdId !== ""
        ? id(input.householdId)
        : null,
    amount = money(input?.amount),
    paymentMethod = method(input?.paymentMethod),
    payerName = text(input?.payerName, "Người nộp", 120, true),
    note = text(input?.note, "Ghi chú"),
    requestKey = key(input?.idempotencyKey).toLowerCase();
  if (payerName.length < 2)
    throw new AppError(400, "Tên người nộp từ 2 đến 120 ký tự.");
  const hash = fingerprint({
    campaignId,
    apartmentId,
    householdId,
    amount,
    paymentMethod,
    payerName,
    note,
  });
  const replay = async (row, c) => {
    if (row.request_fingerprint !== hash)
      throw new AppError(409, "Mã yêu cầu đã được dùng với nội dung khác.");
    await checkDocumentAccess(actor, row.household_id, c);
    return { contribution: rowToCamel(row), replayed: true };
  };
  try {
    return await transaction(async (c) => {
      const campaign = await one(
        `SELECT *,DATE_FORMAT(start_date,'%Y-%m-%d') start_date,DATE_FORMAT(end_date,'%Y-%m-%d') end_date FROM voluntary_campaigns WHERE id=? FOR UPDATE`,
        [campaignId],
        c,
      );
      if (!campaign) throw new AppError(404, "Không tìm thấy đợt.");
      const existing = await one(
        "SELECT * FROM voluntary_contributions WHERE idempotency_key=? FOR UPDATE",
        [requestKey],
        c,
      );
      if (existing) return replay(existing, c);
      if (
        campaign.status !== "OPEN" ||
        today() < campaign.start_date ||
        today() > campaign.end_date
      )
        throw new AppError(
          409,
          "Đợt đã đóng hoặc ngoài thời gian nhận đóng góp.",
        );
      const apt = await one(
          "SELECT * FROM apartments WHERE id=? FOR UPDATE",
          [apartmentId],
          c,
        ),
        h = await one(
          "SELECT id FROM households WHERE apartment_id=? AND status='ACTIVE' FOR UPDATE",
          [apartmentId],
          c,
        );
      if (!apt || !h) throw new AppError(422, "Căn hộ chưa có hộ gia đình.");
      if (householdId && householdId !== Number(h.id))
        throw new AppError(400, "Hộ không thuộc căn hộ.");
      const members = await rows(
        `SELECT id, current_status,
                DATE_FORMAT(status_start_date,'%Y-%m-%d') status_start_date,
                DATE_FORMAT(status_end_date,'%Y-%m-%d') status_end_date
         FROM residents WHERE household_id=? FOR UPDATE`,
        [h.id],
        c,
      );
      let hasActiveMember = false;
      if (members.length > 0) {
        const memberIds = members.map((m) => m.id);
        const placeholders = memberIds.map(() => "?").join(",");
        const memberEvents = await rows(
          `SELECT id, resident_id, status,
                  DATE_FORMAT(start_date,'%Y-%m-%d') start_date,
                  DATE_FORMAT(end_date,'%Y-%m-%d') end_date
           FROM residency_events
           WHERE resident_id IN (${placeholders})
           ORDER BY start_date DESC, id DESC`,
          memberIds,
          c,
        );
        hasActiveMember = members.some(
          (m) =>
            resolveEffectiveResidencyStatus(
              m,
              memberEvents.filter((e) => e.resident_id === m.id),
              today(),
            ).currentStatus !== "Chuyển đi",
        );
      }
      if (!hasActiveMember)
        throw new AppError(422, "Căn hộ hiện không có nhân khẩu đang cư trú.");
      const [result] = await c.query(
        `INSERT INTO voluntary_contributions(campaign_id,apartment_id,household_id,room_number_snapshot,payer_name_snapshot,campaign_name_snapshot,fund_code_snapshot,amount,payment_method,note,idempotency_key,request_fingerprint,receipt_number,recorded_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          campaignId,
          apartmentId,
          h.id,
          apt.room_number,
          payerName,
          campaign.name,
          campaign.fund_code,
          amount,
          paymentMethod,
          note,
          requestKey,
          hash,
          receiptNumber("QY"),
          actor.id,
        ],
      );
      const contribution = rowToCamel(
        await one(
          "SELECT * FROM voluntary_contributions WHERE id=?",
          [result.insertId],
          c,
        ),
      );
      await recordAuditInTransaction(c, {
        actorId: actor.id,
        action: "PAYMENT",
        entityType: "CONTRIBUTION",
        entityId: contribution.id,
        afterData: contribution,
        summary: "Ghi nhận đóng góp tự nguyện",
      });
      return { contribution, replayed: false };
    });
  } catch (err) {
    if (
      err.code === "ER_DUP_ENTRY" &&
      err.message.includes("uq_s2_contribution_key")
    ) {
      const old = await one(
        "SELECT * FROM voluntary_contributions WHERE idempotency_key=?",
        [requestKey],
      );
      if (old) return replay(old);
    }
    throw err;
  }
}
export async function voidContribution(contributionId, input, actor) {
  allow(actor, ["ADMIN", "BQT", "TREASURER"]);
  const n = id(contributionId),
    reason = text(input?.reason, "Lý do", 255, true),
    original = await one(
      "SELECT campaign_id FROM voluntary_contributions WHERE id=?",
      [n],
    );
  if (!original) throw new AppError(404, "Không tìm thấy đóng góp.");
  return transaction(async (c) => {
    await one(
      "SELECT id FROM voluntary_campaigns WHERE id=? FOR UPDATE",
      [original.campaign_id],
      c,
    );
    const before = await one(
      "SELECT * FROM voluntary_contributions WHERE id=? FOR UPDATE",
      [n],
      c,
    );
    if (before.status === "VOIDED")
      throw new AppError(409, "Khoản đóng góp đã hủy.");
    await c.query(
      `UPDATE voluntary_contributions SET status='VOIDED',void_reason=?,voided_by=?,voided_at=CURRENT_TIMESTAMP WHERE id=?`,
      [reason, actor.id, n],
    );
    const contribution = rowToCamel(
      await one("SELECT * FROM voluntary_contributions WHERE id=?", [n], c),
    );
    await recordAuditInTransaction(c, {
      actorId: actor.id,
      action: "VOID_PAYMENT",
      entityType: "CONTRIBUTION",
      entityId: n,
      beforeData: rowToCamel(before),
      afterData: contribution,
      reason,
      summary: "Hủy đóng góp nhầm",
    });
    const campaign = rowToCamel(
      await one(
        `SELECT c.*,
                DATE_FORMAT(c.start_date,'%Y-%m-%d') start_date,
                DATE_FORMAT(c.end_date,'%Y-%m-%d') end_date,
                (SELECT COALESCE(SUM(amount),0) FROM voluntary_contributions v WHERE v.campaign_id=c.id AND v.status='VALID') total_contributed
         FROM voluntary_campaigns c WHERE c.id=?`,
        [original.campaign_id],
        c,
      ),
    );
    if (campaign) {
      campaign.totalContributed = Number(campaign.totalContributed);
      if (campaign.status === "OPEN" && campaign.endDate < today()) {
        campaign.status = "CLOSED";
      }
    }
    return { contribution, campaign };
  });
}
