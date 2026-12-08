import { pool } from "../config/database.js";

function toContribution(row) {
  if (!row) return null;
  return {
    id: row.id,
    campaignId: row.campaign_id,
    campaignName: row.campaign_name || null,
    fundCode: row.fund_code || null,
    apartmentId: row.apartment_id,
    roomNumber: row.room_number || null,
    householdId: row.household_id || null,
    amount: Number(row.amount),
    paymentMethod: row.payment_method,
    contributorName: row.contributor_name,
    recordedBy: row.recorded_by,
    recordedByName: row.recorded_by_name || null,
    contributedAt: row.contributed_at,
    note: row.note || "",
  };
}

export async function createContribution({
  campaignId,
  apartmentId,
  householdId,
  amount,
  paymentMethod,
  contributorName,
  recordedBy,
  note,
}) {
  const [result] = await pool.query(
    `INSERT INTO voluntary_contributions (
      campaign_id,
      apartment_id,
      household_id,
      amount,
      payment_method,
      contributor_name,
      recorded_by,
      note
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      campaignId,
      apartmentId,
      householdId || null,
      amount,
      paymentMethod,
      contributorName,
      recordedBy,
      note || null,
    ],
  );

  const [rows] = await pool.query(
    `SELECT
      vc.id,
      vc.campaign_id,
      c.name AS campaign_name,
      c.fund_code,
      vc.apartment_id,
      a.room_number,
      vc.household_id,
      vc.amount,
      vc.payment_method,
      vc.contributor_name,
      vc.recorded_by,
      u.full_name AS recorded_by_name,
      vc.contributed_at,
      vc.note
     FROM voluntary_contributions vc
     JOIN voluntary_campaigns c ON c.id = vc.campaign_id
     JOIN apartments a ON a.id = vc.apartment_id
     LEFT JOIN users u ON u.id = vc.recorded_by
     WHERE vc.id = ?`,
    [result.insertId],
  );
  return toContribution(rows[0]);
}

export async function listContributions(campaignId = null) {
  const params = [];
  const filterClause = campaignId ? "WHERE vc.campaign_id = ?" : "";
  if (campaignId) params.push(campaignId);

  const [rows] = await pool.query(
    `SELECT
      vc.id,
      vc.campaign_id,
      c.name AS campaign_name,
      c.fund_code,
      vc.apartment_id,
      a.room_number,
      vc.household_id,
      vc.amount,
      vc.payment_method,
      vc.contributor_name,
      vc.recorded_by,
      u.full_name AS recorded_by_name,
      vc.contributed_at,
      vc.note
     FROM voluntary_contributions vc
     JOIN voluntary_campaigns c ON c.id = vc.campaign_id
     JOIN apartments a ON a.id = vc.apartment_id
     LEFT JOIN users u ON u.id = vc.recorded_by
     ${filterClause}
     ORDER BY vc.contributed_at DESC, vc.id DESC`,
    params,
  );
  return rows.map(toContribution);
}

export async function listContributionsByApartmentId(apartmentId) {
  const [rows] = await pool.query(
    `SELECT
      vc.id,
      vc.campaign_id,
      c.name AS campaign_name,
      c.fund_code,
      vc.apartment_id,
      a.room_number,
      vc.household_id,
      vc.amount,
      vc.payment_method,
      vc.contributor_name,
      vc.recorded_by,
      u.full_name AS recorded_by_name,
      vc.contributed_at,
      vc.note
     FROM voluntary_contributions vc
     JOIN voluntary_campaigns c ON c.id = vc.campaign_id
     JOIN apartments a ON a.id = vc.apartment_id
     LEFT JOIN users u ON u.id = vc.recorded_by
     WHERE vc.apartment_id = ?
     ORDER BY vc.contributed_at DESC, vc.id DESC`,
    [apartmentId],
  );
  return rows.map(toContribution);
}

export async function listVoluntarySummaryByPeriod(periodCode = null) {
  const params = [];
  const joinFilter = periodCode
    ? "AND DATE_FORMAT(vc.contributed_at, '%Y-%m') = ?"
    : "";
  if (periodCode) params.push(periodCode);

  const [rows] = await pool.query(
    `SELECT
      c.id AS campaign_id,
      c.fund_code,
      c.name AS campaign_name,
      COUNT(vc.id) AS contribution_count,
      COALESCE(SUM(vc.amount), 0) AS collected_amount
     FROM voluntary_campaigns c
     LEFT JOIN voluntary_contributions vc
       ON vc.campaign_id = c.id ${joinFilter}
     GROUP BY c.id, c.fund_code, c.name
     ORDER BY c.id ASC`,
    params,
  );

  const items = rows.map((row) => ({
    campaignId: row.campaign_id,
    fundCode: row.fund_code,
    campaignName: row.campaign_name,
    contributionCount: Number(row.contribution_count || 0),
    collectedAmount: Math.round(Number(row.collected_amount || 0)),
  }));

  const totalCollected = items.reduce(
    (sum, item) => sum + item.collectedAmount,
    0,
  );

  return {
    items,
    totalCollected,
  };
}
