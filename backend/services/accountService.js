import { transaction, id as parseId, allow } from "../helpers/financial.js";
import {
  rows,
  one,
  recordAuditInTransaction,
} from "../repositories/billingRepository.js";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import {
  clearFailedLogin,
  countAdmins,
  createUser,
  findUserById,
  findUserByUsername,
  listUsers,
  toPublicUser,
  updatePassword,
} from "../repositories/userRepository.js";
import { debug } from "../helpers/debug.js";
import { AppError } from "../helpers/AppError.js";
import {
  validateAccountIssue,
  validateAccountRole,
} from "../validators/accountValidation.js";

const TEMP_PW_CHARS =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

export function generateTemporaryPassword(length = 8) {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += TEMP_PW_CHARS[crypto.randomInt(TEMP_PW_CHARS.length)];
  }
  return out;
}

export async function issueAccount(input, actor = null) {
  if (actor) allow(actor, ["ADMIN"]);
  const username = String(input?.username || "").trim();
  const fullName = String(input?.fullName || "").trim();
  const password = String(input?.password || "");
  const error = validateAccountIssue(username, fullName, password);
  if (error) {
    throw new AppError(400, error);
  }

  const role = String(input?.role || "BQT");
  const roleError = validateAccountRole(role);
  if (roleError) throw new AppError(400, roleError);
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    if (actor) {
      return await transaction(async (c) => {
        const existing = await one(
          "SELECT id FROM users WHERE username = ? FOR UPDATE",
          [username],
          c,
        );
        if (existing) {
          throw new AppError(409, "Tên đăng nhập đã được cấp.");
        }
        const [result] = await c.query(
          `INSERT INTO users (username, full_name, password_hash, role, resident_id, account_status)
           VALUES (?, ?, ?, ?, NULL, 'ACTIVE')`,
          [username, fullName, passwordHash, role],
        );
        const created = {
          id: result.insertId,
          username,
          fullName,
          role,
        };
        await recordAuditInTransaction(c, {
          actorId: actor.id,
          action: "CREATE",
          entityType: "USER_ROLE",
          entityId: created.id,
          beforeData: null,
          afterData: created,
          summary: "Cấp tài khoản nhân sự",
        });
        debug("issued account", username);
        return created;
      });
    }

    if (await findUserByUsername(username)) {
      throw new AppError(409, "Tên đăng nhập đã được cấp.");
    }

    const id = await createUser({
      username,
      fullName,
      passwordHash,
      role,
    });
    debug("issued account", username);
    return {
      id,
      username,
      fullName,
      role,
    };
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "Tên đăng nhập đã được cấp.");
    }
    throw err;
  }
}

export async function getAccounts() {
  const rows = await listUsers();
  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    createdAt: row.created_at,
  }));
}

export async function removeAccount(idInput, currentUserId) {
  const id = Number(idInput);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "Tài khoản không hợp lệ.");
  }

  const target = await findUserById(id);
  if (!target) {
    throw new AppError(404, "Tài khoản không tồn tại.");
  }
  if (target.role === "RESIDENT") {
    throw new AppError(
      400,
      "Tài khoản cư dân được xóa ở màn hình cấp tài khoản cư dân.",
    );
  }
  if (target.id === currentUserId) {
    throw new AppError(400, "Không thể xóa tài khoản đang đăng nhập.");
  }
  if (target.role === "ADMIN" && (await countAdmins()) <= 1) {
    throw new AppError(400, "Không thể xóa quản trị viên cuối cùng.");
  }

  await transaction(async (c) => {
    const users = await rows(
      "SELECT * FROM users WHERE role <> 'RESIDENT' OR id = ? ORDER BY id FOR UPDATE",
      [id],
      c,
    );
    allow(
      users.find((u) => u.id === currentUserId),
      ["ADMIN"],
    );
    const live = users.find((u) => u.id === id);
    if (!live) throw new AppError(404, "Tài khoản không tồn tại.");
    if (live.role === "RESIDENT") {
      throw new AppError(
        400,
        "Tài khoản cư dân được xóa ở màn hình cấp tài khoản cư dân.",
      );
    }
    if (
      live.role === "ADMIN" &&
      users.filter((u) => u.role === "ADMIN").length <= 1
    )
      throw new AppError(400, "Không thể xóa ADMIN cuối cùng.");
    const reference = await one(
      "SELECT id FROM audit_logs WHERE actor_id=? LIMIT 1",
      [id],
      c,
    );
    if (reference)
      throw new AppError(
        409,
        "Tài khoản đã có lịch sử kiểm toán; hãy thu hồi quyền thay vì xóa.",
      );
    await c.query("DELETE FROM users WHERE id=?", [id]);
    await recordAuditInTransaction(c, {
      actorId: currentUserId,
      action: "DELETE",
      entityType: "USER_ROLE",
      entityId: id,
      beforeData: { username: live.username, role: live.role },
      summary: "Xóa tài khoản chưa có chứng từ",
    });
  });
  debug("deleted account", target.username);
  return target.username;
}

export async function resetStaffPassword(
  idInput,
  newPasswordInput,
  actor = null,
) {
  if (actor) allow(actor, ["ADMIN"]);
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

  const passwordHash = await bcrypt.hash(newPassword, 10);

  if (actor) {
    return transaction(async (c) => {
      const target = await one(
        "SELECT * FROM users WHERE id = ? FOR UPDATE",
        [id],
        c,
      );
      if (!target || target.role === "RESIDENT") {
        throw new AppError(404, "Tài khoản không tồn tại.");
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
        beforeData: { username: target.username, role: target.role },
        afterData: {
          username: target.username,
          role: target.role,
          mustChangePassword: true,
        },
        summary: "Đặt lại mật khẩu tạm thời cho nhân sự",
      });
      debug("reset staff password", target.username);
      return {
        username: target.username,
        temporaryPassword: newPassword,
        defaultPassword: newPassword,
        mustChangePassword: true,
      };
    });
  }

  const target = await findUserById(id);
  if (!target || target.role === "RESIDENT") {
    throw new AppError(404, "Tài khoản không tồn tại.");
  }

  await updatePassword(id, passwordHash, { mustChangePassword: true });
  await clearFailedLogin(id);
  debug("reset staff password", target.username);
  return {
    username: target.username,
    temporaryPassword: newPassword,
    defaultPassword: newPassword,
    mustChangePassword: true,
  };
}

export async function assignAccountRole(idInput, roleInput, currentUserId) {
  const targetId = parseId(idInput),
    role = String(roleInput || "").trim();
  const error = validateAccountRole(role);
  if (error) throw new AppError(400, error);
  if (targetId === currentUserId && role !== "ADMIN")
    throw new AppError(400, "Không thể tự hạ quyền tài khoản đang đăng nhập.");
  return transaction(async (c) => {
    const users = await rows(
      "SELECT * FROM users WHERE role <> 'RESIDENT' OR id = ? ORDER BY id FOR UPDATE",
      [targetId],
      c,
    );
    const actor = users.find((u) => u.id === currentUserId),
      target = users.find((u) => u.id === targetId);
    allow(actor, ["ADMIN"]);
    if (!target) throw new AppError(404, "Tài khoản không tồn tại.");
    if (target.role === "RESIDENT")
      throw new AppError(
        400,
        "Không thể gán quyền nhân sự cho tài khoản cư dân.",
      );
    if (
      target.role === "ADMIN" &&
      role !== "ADMIN" &&
      users.filter((u) => u.role === "ADMIN").length <= 1
    )
      throw new AppError(400, "Không thể hạ quyền ADMIN cuối cùng.");
    if (target.role === role) return toPublicUser(target);
    await c.query(
      "UPDATE users SET role=?,token_version=COALESCE(token_version,0)+1 WHERE id=?",
      [role, targetId],
    );
    const updated = await one("SELECT * FROM users WHERE id=?", [targetId], c);
    await recordAuditInTransaction(c, {
      actorId: currentUserId,
      action: "ROLE_CHANGE",
      entityType: "USER_ROLE",
      entityId: targetId,
      beforeData: { role: target.role },
      afterData: { role },
      summary: "Đổi vai trò và thu hồi phiên cũ",
    });
    return toPublicUser(updated);
  });
}
