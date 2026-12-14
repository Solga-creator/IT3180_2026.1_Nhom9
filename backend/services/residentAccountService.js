import bcrypt from "bcrypt";
import { AppError } from "../helpers/AppError.js";
import { allow, date as parseDate, transaction } from "../helpers/financial.js";
import { recordAuditInTransaction } from "../repositories/billingRepository.js";
import { debug } from "../helpers/debug.js";
import { validateResidentAccount } from "../validators/accountValidation.js";
import { generateTemporaryPassword } from "./accountService.js";
import {
  getEffectiveResidencyStatuses,
  resolveEffectiveResidencyStatus,
} from "../repositories/residentRepository.js";
import {
  clearFailedLogin,
  createUser,
  deleteUser,
  findResidentsByRoomAndName,
  findResidentIdentity,
  findResidenceForUser,
  findUserById,
  findUserByResidentId,
  findUserByUsername,
  listHouseholdEventsByHouseholdId,
  listHouseholdMembersByHouseholdId,
  listResidentAccounts,
  listResidentsWithoutAccount,
  updateAccountStatus,
  updatePassword,
} from "../repositories/userRepository.js";

async function verifyActiveResidentInTx(c, residentId, movedOutMessage) {
  const [resRows] = await c.query(
    `SELECT id, current_status,
            DATE_FORMAT(status_start_date, '%Y-%m-%d') AS status_start_date,
            DATE_FORMAT(status_end_date, '%Y-%m-%d') AS status_end_date
     FROM residents
     WHERE id = ?
     FOR UPDATE`,
    [residentId],
  );
  if (!resRows[0]) {
    throw new AppError(404, "Nhân khẩu không tồn tại.");
  }
  const [evRows] = await c.query(
    `SELECT id, resident_id, status,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date
     FROM residency_events
     WHERE resident_id = ?
     ORDER BY start_date DESC, id DESC`,
    [residentId],
  );
  const eff = resolveEffectiveResidencyStatus(resRows[0], evRows);
  if (eff.currentStatus === "Chuyển đi") {
    throw new AppError(400, movedOutMessage);
  }
  return resRows[0];
}

export function maskCccd(cccd, isSelf = false) {
  const raw = String(cccd || "").trim();
  if (!raw) return "";
  if (isSelf) return raw;
  return raw.length > 4
    ? `${"*".repeat(raw.length - 4)}${raw.slice(-4)}`
    : "****";
}

export async function getResidentAccountOptions() {
  const rows = await listResidentsWithoutAccount();
  if (rows.length === 0) return [];
  const statusMap = await getEffectiveResidencyStatuses(
    rows.map((row) => row.id),
  );
  return rows
    .filter((row) => {
      const effectiveStatus = statusMap.get(row.id);
      return Boolean(effectiveStatus) && effectiveStatus !== "Chuyển đi";
    })
    .map((row) => ({
      id: row.id,
      fullName: row.full_name,
      roomNumber: row.room_number,
      relationship: row.relationship_to_head,
    }));
}

export async function getResidentAccounts() {
  const rows = await listResidentAccounts();
  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    accountStatus: row.account_status || "ACTIVE",
    fullName: row.full_name,
    roomNumber: row.room_number,
    createdAt: row.created_at,
  }));
}

export async function registerResidentAccount(input) {
  const roomNumber = String(input?.roomNumber || "").trim();
  const fullName = String(input?.fullName || "").trim();
  const birthDateRaw = String(input?.birthDate || "").trim();
  const username = String(input?.username || "").trim();
  const password = String(input?.password || "");

  if (!roomNumber || !fullName || !birthDateRaw) {
    throw new AppError(
      400,
      "Nhập đầy đủ số phòng, họ tên và ngày sinh nhân khẩu đã đăng ký với BQT.",
    );
  }
  const birthDate = parseDate(birthDateRaw, "Ngày sinh");

  const error = validateResidentAccount(username, password);
  if (error) {
    throw new AppError(400, error);
  }

  const candidates = await findResidentsByRoomAndName(roomNumber, fullName);
  const matchedByDob = candidates.filter(
    (c) => String(c.birth_date || "").slice(0, 10) === birthDate,
  );
  if (matchedByDob.length === 0) {
    throw new AppError(
      400,
      "Thông tin đăng ký chưa khớp hồ sơ đang cư trú hoặc không đủ điều kiện. Vui lòng kiểm tra lại hoặc liên hệ Ban quản trị.",
    );
  }

  const statusMap = await getEffectiveResidencyStatuses(
    matchedByDob.map((c) => c.id),
  );
  const activeMatches = matchedByDob.filter((c) => {
    const eff = statusMap.get(c.id);
    return Boolean(eff) && eff !== "Chuyển đi";
  });
  if (activeMatches.length === 0) {
    throw new AppError(
      400,
      "Thông tin đăng ký chưa khớp hồ sơ đang cư trú hoặc không đủ điều kiện. Vui lòng kiểm tra lại hoặc liên hệ Ban quản trị.",
    );
  }

  let resident = null;
  for (const candidate of activeMatches) {
    if (!(await findUserByResidentId(candidate.id))) {
      resident = candidate;
      break;
    }
  }
  if (!resident) {
    throw new AppError(
      400,
      "Thông tin đăng ký chưa khớp hồ sơ đang cư trú hoặc không đủ điều kiện. Vui lòng kiểm tra lại hoặc liên hệ Ban quản trị.",
    );
  }
  if (await findUserByUsername(username)) {
    throw new AppError(409, "Tên đăng nhập đã tồn tại.");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let id;
  try {
    id = await createUser({
      username,
      fullName: resident.full_name,
      passwordHash,
      role: "RESIDENT",
      residentId: resident.id,
      accountStatus: "PENDING",
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw new AppError(
        409,
        String(err.message || "").includes("uq_users_resident")
          ? "Nhân khẩu này đã có tài khoản hoặc đang chờ duyệt."
          : "Tên đăng nhập đã tồn tại.",
      );
    }
    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      throw new AppError(404, "Nhân khẩu không tồn tại.");
    }
    throw err;
  }
  debug("registered pending resident account", username);
  return {
    id,
    username,
    fullName: resident.full_name,
    roomNumber: resident.room_number,
    accountStatus: "PENDING",
  };
}

export async function approveResidentAccount(idInput, actor = null) {
  if (actor) allow(actor, ["ADMIN", "BQT"]);
  const id = Number(idInput);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "Tài khoản không hợp lệ.");
  }

  const target = await findUserById(id);
  if (!target || target.role !== "RESIDENT") {
    throw new AppError(404, "Tài khoản cư dân không tồn tại.");
  }
  if (target.account_status === "ACTIVE") {
    throw new AppError(409, "Tài khoản này đã được phê duyệt trước đó.");
  }
  const residentId = Number(target.resident_id);
  if (!Number.isInteger(residentId) || residentId <= 0) {
    throw new AppError(404, "Nhân khẩu không tồn tại.");
  }

  if (actor) {
    await transaction(async (c) => {
      const [lockedRows] = await c.query(
        `SELECT * FROM users WHERE id = ? FOR UPDATE`,
        [id],
      );
      const liveTarget = lockedRows[0];
      if (!liveTarget || liveTarget.role !== "RESIDENT") {
        throw new AppError(404, "Tài khoản cư dân không tồn tại.");
      }
      if (liveTarget.account_status !== "PENDING") {
        throw new AppError(409, "Tài khoản này đã được phê duyệt trước đó.");
      }
      const liveResidentId = Number(liveTarget.resident_id);
      if (!Number.isInteger(liveResidentId) || liveResidentId <= 0) {
        throw new AppError(404, "Nhân khẩu không tồn tại.");
      }
      await verifyActiveResidentInTx(
        c,
        liveResidentId,
        "Nhân khẩu đã chuyển đi, không thể duyệt tài khoản cư dân.",
      );
      await c.query(`UPDATE users SET account_status = 'ACTIVE' WHERE id = ?`, [
        id,
      ]);
      await recordAuditInTransaction(c, {
        actorId: actor.id,
        action: "UPDATE",
        entityType: "USER_ROLE",
        entityId: id,
        beforeData: {
          username: liveTarget.username,
          accountStatus: liveTarget.account_status,
        },
        afterData: { username: liveTarget.username, accountStatus: "ACTIVE" },
        summary: "Phê duyệt tài khoản cư dân",
      });
    });
  } else {
    const statusMap = await getEffectiveResidencyStatuses([residentId]);
    const effectiveStatus = statusMap.get(residentId);
    if (!effectiveStatus) {
      throw new AppError(404, "Nhân khẩu không tồn tại.");
    }
    if (effectiveStatus === "Chuyển đi") {
      throw new AppError(
        400,
        "Nhân khẩu đã chuyển đi, không thể duyệt tài khoản cư dân.",
      );
    }
    await updateAccountStatus(id, "ACTIVE");
  }
  debug("approved resident account", target.username);
  return {
    id: target.id,
    username: target.username,
    accountStatus: "ACTIVE",
  };
}

export async function resetResidentPassword(
  idInput,
  newPasswordInput,
  actor = null,
) {
  if (actor) allow(actor, ["ADMIN", "BQT"]);
  const id = Number(idInput);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "Tài khoản không hợp lệ.");
  }

  let newPassword;
  if (newPasswordInput !== undefined && newPasswordInput !== null && newPasswordInput !== "") {
    if (typeof newPasswordInput !== "string") {
      throw new AppError(400, "Mật khẩu đặt lại không hợp lệ.");
    }
    const trimmed = newPasswordInput.trim();
    if (!trimmed) {
      throw new AppError(400, "Mật khẩu đặt lại không được chỉ gồm khoảng trắng.");
    }
    if (trimmed.length < 6) {
      throw new AppError(400, "Mật khẩu đặt lại tối thiểu 6 ký tự.");
    }
    if (trimmed.length > 72) {
      throw new AppError(400, "Mật khẩu đặt lại tối đa 72 ký tự.");
    }
    newPassword = trimmed;
  } else {
    newPassword = generateTemporaryPassword(8);
  }

  const target = await findUserById(id);
  if (!target || target.role !== "RESIDENT") {
    throw new AppError(404, "Tài khoản cư dân không tồn tại.");
  }
  if (target.account_status !== "ACTIVE") {
    throw new AppError(
      409,
      "Chỉ được đặt lại mật khẩu cho tài khoản cư dân đã được duyệt hoạt động.",
    );
  }
  const residentId = Number(target.resident_id);
  if (!Number.isInteger(residentId) || residentId <= 0) {
    throw new AppError(403, "Tài khoản cư dân chưa gắn nhân khẩu hợp lệ.");
  }
  const statusMap = await getEffectiveResidencyStatuses([residentId]);
  const effectiveStatus = statusMap.get(residentId);
  if (!effectiveStatus || effectiveStatus === "Chuyển đi") {
    throw new AppError(
      403,
      "Nhân khẩu đã chuyển đi; không thể đặt lại mật khẩu cho tài khoản hộ cũ.",
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  if (actor) {
    await transaction(async (c) => {
      const [lockedRows] = await c.query(
        `SELECT * FROM users WHERE id = ? FOR UPDATE`,
        [id],
      );
      const liveTarget = lockedRows[0];
      if (!liveTarget || liveTarget.role !== "RESIDENT") {
        throw new AppError(404, "Tài khoản cư dân không tồn tại.");
      }
      await c.query(
        `UPDATE users
         SET password_hash = ?,
             token_version = COALESCE(token_version, 0) + 1,
             must_change_password = 1,
             failed_login_attempts = 0,
             locked_until = NULL
         WHERE id = ?`,
        [passwordHash, id],
      );
      await recordAuditInTransaction(c, {
        actorId: actor.id,
        action: "UPDATE",
        entityType: "USER_ROLE",
        entityId: id,
        beforeData: { username: liveTarget.username, role: "RESIDENT" },
        afterData: {
          username: liveTarget.username,
          role: "RESIDENT",
          mustChangePassword: true,
        },
        summary: "Đặt lại mật khẩu tạm thời cho cư dân",
      });
    });
  } else {
    await updatePassword(id, passwordHash, { mustChangePassword: true });
    await clearFailedLogin(id);
  }
  debug("reset resident password", target.username);
  return {
    username: target.username,
    temporaryPassword: newPassword,
    defaultPassword: newPassword,
    mustChangePassword: true,
  };
}

export async function issueResidentAccount(input, actor = null) {
  if (actor) allow(actor, ["ADMIN", "BQT"]);
  const residentId = Number(input?.residentId);
  const username = String(input?.username || "").trim();
  const password = String(input?.password || "");
  if (!Number.isInteger(residentId) || residentId <= 0) {
    throw new AppError(400, "Chọn nhân khẩu cần cấp tài khoản.");
  }

  const error = validateResidentAccount(username, password);
  if (error) {
    throw new AppError(400, error);
  }

  const resident = await findResidentIdentity(residentId);
  if (!resident) {
    throw new AppError(404, "Nhân khẩu không tồn tại.");
  }
  const statusMap = await getEffectiveResidencyStatuses([resident.id]);
  const effectiveStatus = statusMap.get(resident.id);
  if (!effectiveStatus) {
    throw new AppError(404, "Nhân khẩu không tồn tại.");
  }
  if (effectiveStatus === "Chuyển đi") {
    throw new AppError(
      400,
      "Nhân khẩu đã chuyển đi, không thể cấp tài khoản cư dân.",
    );
  }
  if (await findUserByResidentId(residentId)) {
    throw new AppError(409, "Nhân khẩu này đã có tài khoản.");
  }
  if (await findUserByUsername(username)) {
    throw new AppError(409, "Tên đăng nhập đã được cấp.");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let id;
  try {
    if (actor) {
      id = await transaction(async (c) => {
        await verifyActiveResidentInTx(
          c,
          residentId,
          "Nhân khẩu đã chuyển đi, không thể cấp tài khoản cư dân.",
        );
        const [result] = await c.query(
          `INSERT INTO users (username, full_name, password_hash, role, resident_id, account_status)
           VALUES (?, ?, ?, 'RESIDENT', ?, 'ACTIVE')`,
          [username, resident.full_name, passwordHash, residentId],
        );
        await recordAuditInTransaction(c, {
          actorId: actor.id,
          action: "CREATE",
          entityType: "USER_ROLE",
          entityId: result.insertId,
          beforeData: null,
          afterData: {
            username,
            fullName: resident.full_name,
            roomNumber: resident.room_number,
            role: "RESIDENT",
            accountStatus: "ACTIVE",
          },
          summary: "Cấp tài khoản cư dân",
        });
        return result.insertId;
      });
    } else {
      id = await createUser({
        username,
        fullName: resident.full_name,
        passwordHash,
        role: "RESIDENT",
        residentId,
        accountStatus: "ACTIVE",
      });
    }
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw new AppError(
        409,
        String(err.message || "").includes("uq_users_resident")
          ? "Nhân khẩu này đã có tài khoản."
          : "Tên đăng nhập đã được cấp.",
      );
    }
    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      throw new AppError(404, "Nhân khẩu không tồn tại.");
    }
    throw err;
  }
  debug("issued resident account", username);
  return {
    id,
    username,
    fullName: resident.full_name,
    roomNumber: resident.room_number,
    role: "RESIDENT",
    accountStatus: "ACTIVE",
  };
}

export async function removeResidentAccount(idInput, actor = null) {
  if (actor) allow(actor, ["ADMIN", "BQT"]);
  const id = Number(idInput);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "Tài khoản không hợp lệ.");
  }

  const target = await findUserById(id);
  if (!target || target.role !== "RESIDENT") {
    throw new AppError(404, "Tài khoản cư dân không tồn tại.");
  }

  if (actor) {
    await transaction(async (c) => {
      const [lockedRows] = await c.query(
        `SELECT * FROM users WHERE id = ? FOR UPDATE`,
        [id],
      );
      const liveTarget = lockedRows[0];
      if (!liveTarget || liveTarget.role !== "RESIDENT") {
        throw new AppError(404, "Tài khoản cư dân không tồn tại.");
      }
      await c.query(`DELETE FROM users WHERE id = ?`, [id]);
      await recordAuditInTransaction(c, {
        actorId: actor.id,
        action: "DELETE",
        entityType: "USER_ROLE",
        entityId: id,
        beforeData: {
          username: liveTarget.username,
          role: liveTarget.role,
          accountStatus: liveTarget.account_status,
        },
        afterData: null,
        summary: "Xóa hoặc từ chối tài khoản cư dân",
      });
    });
  } else {
    await deleteUser(id);
  }
  debug("deleted resident account", target.username);
  return target.username;
}

export async function getMyResidence(user) {
  if (user?.role !== "RESIDENT") {
    throw new AppError(403, "Chỉ cư dân xem thông tin căn hộ của mình.");
  }

  const residence = await findResidenceForUser(user.id);
  if (!residence) {
    throw new AppError(404, "Tài khoản chưa gắn với nhân khẩu.");
  }

  const [members, events] = await Promise.all([
    residence.household_id
      ? listHouseholdMembersByHouseholdId(residence.household_id)
      : [],
    residence.household_id
      ? listHouseholdEventsByHouseholdId(residence.household_id)
      : [],
  ]);

  const selfEvents = events.filter((e) => e.resident_id === residence.resident_id);
  const selfEffective = resolveEffectiveResidencyStatus(residence, selfEvents);
  if (selfEffective.currentStatus === "Chuyển đi") {
    throw new AppError(
      403,
      "Nhân khẩu đã chuyển đi, quyền truy cập thông tin hộ gia đình cũ đã kết thúc.",
    );
  }

  const membersWithEffectiveStatus = members.map((m) => {
    const memberEvents = events.filter((e) => e.resident_id === m.id);
    const effective = resolveEffectiveResidencyStatus(m, memberEvents);
    return {
      ...m,
      current_status: effective.currentStatus,
      status_start_date: effective.statusStartDate,
      status_end_date: effective.statusEndDate,
    };
  });

  const activeMembers = membersWithEffectiveStatus.filter(
    (m) => m.current_status !== "Chuyển đi",
  );
  const activeMemberIds = new Set(activeMembers.map((m) => m.id));
  const head = activeMembers.find(
    (m) =>
      m.relationship_to_head === "Chủ hộ" ||
      (residence.head_resident_id &&
        Number(m.id) === Number(residence.head_resident_id)),
  );

  return {
    fullName: residence.full_name,
    birthDate: residence.birth_date,
    cccd: maskCccd(residence.cccd, true),
    roomNumber: residence.room_number,
    area: residence.area ? Number(residence.area) : null,
    relationship: residence.relationship_to_head,
    currentStatus: selfEffective.currentStatus || "Thường trú",
    headName: head ? head.full_name : null,
    memberCount: activeMembers.length || 1,
    members: activeMembers.map((m) => ({
      id: m.id,
      fullName: m.full_name,
      birthDate: m.birth_date,
      cccd: maskCccd(m.cccd, m.id === residence.resident_id),
      relationship: m.relationship_to_head,
      currentStatus: m.current_status,
      statusStartDate: m.status_start_date,
      statusEndDate: m.status_end_date,
    })),
    residencyHistory: events
      .filter((e) => activeMemberIds.has(e.resident_id))
      .map((e) => ({
        id: e.id,
        residentName: e.full_name,
        status: e.status,
        startDate: e.start_date,
        endDate: e.end_date,
      })),
  };
}
