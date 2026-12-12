import { paginated } from "../repositories/billingRepository.js";
import { AppError } from "../helpers/AppError.js";
import {
  allow,
  id,
  text,
  date,
  today,
  transaction,
  rowToCamel,
  escapeLike,
} from "../helpers/financial.js";
import {
  one,
  recordAuditInTransaction,
} from "../repositories/billingRepository.js";
import { residentHousehold } from "./residentBillingService.js";
export async function getCampaigns(query = {}, actor) {
  allow(actor, ["ADMIN", "BQT", "ACCOUNTANT", "TREASURER", "RESIDENT"]);
  const residentHouseholdId =
    actor.role === "RESIDENT" ? await residentHousehold(actor) : null;
  const currentDay = today();
  const where = [],
    params = [];
  if (query.status) {
    if (!["OPEN", "CLOSED"].includes(query.status))
      throw new AppError(400, "Trạng thái đợt không hợp lệ.");
    if (query.status === "OPEN") {
      where.push("c.status='OPEN'", "c.end_date>=?");
      params.push(currentDay);
    } else {
      where.push("(c.status='CLOSED' OR c.end_date<?)");
      params.push(currentDay);
    }
  }
  if (query.activeOnly !== undefined && query.activeOnly !== "") {
    if (!["true", "false", true, false].includes(query.activeOnly))
      throw new AppError(400, "Tham số activeOnly không hợp lệ.");
    if (query.activeOnly === true || query.activeOnly === "true") {
      if (query.status === "CLOSED") {
        throw new AppError(
          400,
          "Không thể kết hợp status=CLOSED với activeOnly=true.",
        );
      }
      where.push("c.status='OPEN'", "c.start_date<=?", "c.end_date>=?");
      params.push(currentDay, currentDay);
    }
  }
  if (query.search) {
    const q = text(query.search, "Từ khóa", 120);
    if (q) {
      const escaped = escapeLike(q);
      where.push("(c.name LIKE ? OR c.fund_code LIKE ?)");
      params.push(`%${escaped}%`, `%${escaped.toUpperCase()}%`);
    }
  }
  const filter = where.length ? "WHERE " + where.join(" AND ") : "";
  const mySelect =
    residentHouseholdId !== null
      ? `,\n (SELECT COALESCE(SUM(amount),0) FROM voluntary_contributions v WHERE v.campaign_id=c.id AND v.household_id=? AND v.status='VALID') my_contributed`
      : "";
  const sqlParams =
    residentHouseholdId !== null ? [residentHouseholdId, ...params] : params;
  const result = await paginated(
    `SELECT c.*,
 (SELECT COALESCE(SUM(amount),0) FROM voluntary_contributions v WHERE v.campaign_id=c.id AND v.status='VALID') total_contributed${mySelect}
 FROM voluntary_campaigns c ${filter} ORDER BY c.start_date DESC,c.id DESC`,
    sqlParams,
    query,
  );
  for (const c of result.items) {
    c.totalContributed = Number(c.totalContributed);
    if (
      c.status === "OPEN" &&
      c.endDate &&
      String(c.endDate).slice(0, 10) < currentDay
    ) {
      c.status = "CLOSED";
    }
    if (residentHouseholdId !== null) {
      c.myContributed = Number(c.myContributed || 0);
      delete c.createdBy;
    }
  }
  return result;
}

export async function createCampaign(input, actor) {
  allow(actor, ["ADMIN", "BQT", "ACCOUNTANT"]);
  const name = text(input?.name, "Tên đợt", 150, true),
    fundCode = text(input?.fundCode, "Mã quỹ", 50, true).toUpperCase(),
    description = text(input?.description, "Mô tả", 2000),
    startDate = date(input?.startDate),
    endDate = date(input?.endDate);
  if (
    name.length < 2 ||
    !/^[A-Z0-9_]{2,50}$/.test(fundCode) ||
    endDate < startDate
  )
    throw new AppError(400, "Tên, mã quỹ hoặc khoảng ngày không hợp lệ.");
  return transaction(async (c) => {
    const [result] = await c.query(
      `INSERT INTO voluntary_campaigns(name,fund_code,description,start_date,end_date,created_by) VALUES(?,?,?,?,?,?)`,
      [name, fundCode, description, startDate, endDate, actor.id],
    );
    const campaign = rowToCamel(
      await one(
        `SELECT *,DATE_FORMAT(start_date,'%Y-%m-%d') start_date,DATE_FORMAT(end_date,'%Y-%m-%d') end_date FROM voluntary_campaigns WHERE id=?`,
        [result.insertId],
        c,
      ),
    );
    if (campaign) campaign.totalContributed = 0;
    await recordAuditInTransaction(c, {
      actorId: actor.id,
      action: "CREATE",
      entityType: "CAMPAIGN",
      entityId: campaign.id,
      afterData: campaign,
      summary: "Tạo đợt vận động",
    });
    return { campaign };
  });
}
export async function changeCampaignStatus(campaignId, status, actor) {
  allow(actor, ["ADMIN", "BQT", "ACCOUNTANT"]);
  if (status !== "CLOSED")
    throw new AppError(400, "Chỉ cho phép đóng đợt; không mở lại đợt đã đóng.");
  return transaction(async (c) => {
    const n = id(campaignId),
      before = await one(
        `SELECT c.*,
                DATE_FORMAT(c.start_date,'%Y-%m-%d') start_date,
                DATE_FORMAT(c.end_date,'%Y-%m-%d') end_date,
                (SELECT COALESCE(SUM(amount),0) FROM voluntary_contributions v WHERE v.campaign_id=c.id AND v.status='VALID') total_contributed
         FROM voluntary_campaigns c WHERE c.id=? FOR UPDATE`,
        [n],
        c,
      );
    if (!before) throw new AppError(404, "Không tìm thấy đợt.");
    if (before.status === "CLOSED") {
      const closed = rowToCamel(before);
      closed.totalContributed = Number(closed.totalContributed ?? 0);
      return { campaign: closed };
    }
    await c.query(`UPDATE voluntary_campaigns SET status='CLOSED' WHERE id=?`, [
      n,
    ]);
    const campaign = rowToCamel(
      await one(
        `SELECT c.*,
                DATE_FORMAT(c.start_date,'%Y-%m-%d') start_date,
                DATE_FORMAT(c.end_date,'%Y-%m-%d') end_date,
                (SELECT COALESCE(SUM(amount),0) FROM voluntary_contributions v WHERE v.campaign_id=c.id AND v.status='VALID') total_contributed
         FROM voluntary_campaigns c WHERE c.id=?`,
        [n],
        c,
      ),
    );
    if (campaign) campaign.totalContributed = Number(campaign.totalContributed ?? 0);
    await recordAuditInTransaction(c, {
      actorId: actor.id,
      action: "UPDATE",
      entityType: "CAMPAIGN",
      entityId: n,
      beforeData: rowToCamel(before),
      afterData: campaign,
      summary: "Đóng đợt vận động",
    });
    return { campaign };
  });
}
