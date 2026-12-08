import { pool } from "../config/database.js";

function toCampaign(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    fundCode: row.fund_code,
    description: row.description || "",
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    createdBy: row.created_by,
    createdByName: row.created_by_name || null,
    totalCollected: Number(row.total_collected || 0),
    contributionCount: Number(row.contribution_count || 0),
    createdAt: row.created_at,
  };
}

export async function listCampaigns() {
  const [rows] = await pool.query(
    `SELECT
      c.id,
      c.name,
      c.fund_code,
      c.description,
      DATE_FORMAT(c.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(c.end_date, '%Y-%m-%d') AS end_date,
      c.status,
      c.created_by,
      u.full_name AS created_by_name,
      COALESCE(SUM(vc.amount), 0) AS total_collected,
      COUNT(vc.id) AS contribution_count,
      c.created_at
     FROM voluntary_campaigns c
     LEFT JOIN users u ON u.id = c.created_by
     LEFT JOIN voluntary_contributions vc ON vc.campaign_id = c.id
     GROUP BY c.id, c.name, c.fund_code, c.description, c.start_date, c.end_date, c.status, c.created_by, u.full_name, c.created_at
     ORDER BY c.start_date DESC, c.id DESC`,
  );
  return rows.map(toCampaign);
}

export async function findCampaignById(id, executor = pool) {
  const [rows] = await executor.query(
    `SELECT
      c.id,
      c.name,
      c.fund_code,
      c.description,
      DATE_FORMAT(c.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(c.end_date, '%Y-%m-%d') AS end_date,
      c.status,
      c.created_by,
      u.full_name AS created_by_name,
      0 AS total_collected,
      0 AS contribution_count,
      c.created_at
     FROM voluntary_campaigns c
     LEFT JOIN users u ON u.id = c.created_by
     WHERE c.id = ?`,
    [id],
  );
  return toCampaign(rows[0]);
}

export async function findCampaignByFundCode(fundCode) {
  const [rows] = await pool.query(
    `SELECT id, name, fund_code
     FROM voluntary_campaigns
     WHERE fund_code = ?`,
    [fundCode],
  );
  return rows[0] || null;
}

export async function createCampaign({
  name,
  fundCode,
  description,
  startDate,
  endDate,
  createdBy,
}) {
  const [result] = await pool.query(
    `INSERT INTO voluntary_campaigns (
      name,
      fund_code,
      description,
      start_date,
      end_date,
      created_by
    )
    VALUES (?, ?, ?, ?, ?, ?)`,
    [name, fundCode, description || null, startDate, endDate, createdBy],
  );
  return findCampaignById(result.insertId);
}

export async function updateCampaignStatus(id, status) {
  await pool.query(
    `UPDATE voluntary_campaigns
     SET status = ?
     WHERE id = ?`,
    [status, id],
  );
  return findCampaignById(id);
}
