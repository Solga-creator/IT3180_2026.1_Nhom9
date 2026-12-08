import bcrypt from "bcrypt";
import {
  countAdmins,
  createUser,
  deleteUser,
  findUserById,
  findUserByUsername,
  listUsers,
  toPublicUser,
  updateUserRole,
} from "../repositories/userRepository.js";
import { debug } from "../helpers/debug.js";
import { AppError } from "../helpers/AppError.js";
import { DOMAIN_EVENTS } from "../observers/auditLogObserver.js";
import { domainEventBus } from "../observers/domainEventBus.js";
import {
  validateAccountIssue,
  validateAccountRole,
} from "../validators/accountValidation.js";

export async function issueAccount(input) {
  const username = String(input?.username || "").trim();
  const fullName = String(input?.fullName || "").trim();
  const password = String(input?.password || "");
  const role = String(input?.role || "BQT").trim();

  const error = validateAccountIssue(username, fullName, password);
  if (error) {
    throw new AppError(400, error);
  }
  const roleError = validateAccountRole(role);
  if (roleError) {
    throw new AppError(400, roleError);
  }

  if (await findUserByUsername(username)) {
    throw new AppError(409, "Tên đăng nhập đã được cấp.");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const id = await createUser({
    username,
    fullName,
    passwordHash,
    role,
  });
  debug("issued account", username, role);
  return {
    id,
    username,
    fullName,
    role,
  };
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
    throw new AppError(400, "Tài khoản cư dân được xóa ở màn hình cấp tài khoản cư dân.");
  }
  if (target.id === currentUserId) {
    throw new AppError(400, "Không thể xóa tài khoản đang đăng nhập.");
  }
  if (target.role === "ADMIN" && (await countAdmins()) <= 1) {
    throw new AppError(400, "Không thể xóa quản trị viên cuối cùng.");
  }

  await deleteUser(id);
  debug("deleted account", target.username);
  return target.username;
}

export async function assignAccountRole(idInput, roleInput, currentUserId) {
  const id = Number(idInput);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "Tài khoản không hợp lệ.");
  }

  const role = String(roleInput || "").trim();
  const roleError = validateAccountRole(role);
  if (roleError) {
    throw new AppError(400, roleError);
  }

  const target = await findUserById(id);
  if (!target) {
    throw new AppError(404, "Tài khoản không tồn tại.");
  }
  if (target.role === "RESIDENT") {
    throw new AppError(400, "Không thể gán vai trò quản trị cho tài khoản cư dân.");
  }
  if (target.id === currentUserId && role !== "ADMIN") {
    throw new AppError(400, "Không thể tự hạ quyền tài khoản đang đăng nhập.");
  }
  if (target.role === "ADMIN" && role !== "ADMIN" && (await countAdmins()) <= 1) {
    throw new AppError(400, "Không thể hạ quyền quản trị viên cuối cùng.");
  }

  const updated = await updateUserRole(id, role);
  await domainEventBus.publish(DOMAIN_EVENTS.ACCOUNT_ROLE_UPDATED, {
    actorId: currentUserId,
    action: "UPDATE",
    entityType: "ACCOUNT_ROLE",
    entityId: id,
    oldValues: { username: target.username, role: target.role },
    newValues: { username: target.username, role },
  });

  return toPublicUser(updated);
}
