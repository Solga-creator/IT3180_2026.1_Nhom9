import bcrypt from "bcrypt";
import {
  clearFailedLogin,
  findPasswordHash,
  findUserById,
  findUserByUsername,
  recordFailedLogin,
  toPublicUser,
  updatePassword,
  updateProfile,
} from "../repositories/userRepository.js";
import { debug } from "../helpers/debug.js";
import { AppError } from "../helpers/AppError.js";
import { signToken } from "../middlewares/auth.js";
import {
  validatePasswordChange,
  validateProfile,
} from "../validators/authValidation.js";
import { getEffectiveResidencyStatuses } from "../repositories/residentRepository.js";

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 5;
// Dummy bcrypt hash to keep response timing consistent when username does not exist
const DUMMY_PASSWORD_HASH =
  "$2b$10$CwTycUXWue0Thq9StjUM0uJ8uP2pR0N0sM9R2mG2p7i/4eH8qQ8mK";

export async function login(usernameInput, passwordInput) {
  const username = String(usernameInput || "").trim();
  const password = String(passwordInput || "");
  if (!username || !password) {
    throw new AppError(400, "Nhập tên đăng nhập và mật khẩu.");
  }

  const user = await findUserByUsername(username);
  if (user?.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    throw new AppError(
      423,
      "Tài khoản đang tạm khóa 5 phút do nhập sai mật khẩu quá 5 lần. Vui lòng thử lại sau.",
    );
  }

  const validPassword = user
    ? await bcrypt.compare(password, user.password_hash)
    : (await bcrypt.compare(password, DUMMY_PASSWORD_HASH), false);
  if (!validPassword) {
    if (user?.id) {
      const updated = await recordFailedLogin(
        user.id,
        MAX_FAILED_LOGIN_ATTEMPTS,
        LOCK_DURATION_MINUTES,
      );
      if (
        updated?.locked_until &&
        new Date(updated.locked_until).getTime() > Date.now()
      ) {
        throw new AppError(
          423,
          "Tài khoản đang tạm khóa 5 phút do nhập sai mật khẩu quá 5 lần. Vui lòng thử lại sau.",
        );
      }
    }
    debug("login failed", username);
    throw new AppError(401, "Tên đăng nhập hoặc mật khẩu không đúng.");
  }

  if (user.account_status === "PENDING") {
    throw new AppError(
      403,
      "Tài khoản đang chờ Ban quản trị phê duyệt. Vui lòng quay lại sau.",
    );
  }

  if (user.role === "RESIDENT") {
    const residentId = Number(user.resident_id);
    if (!Number.isInteger(residentId) || residentId <= 0) {
      throw new AppError(
        403,
        "Tài khoản chưa gắn với nhân khẩu đang cư trú hợp lệ.",
      );
    }
    const statusMap = await getEffectiveResidencyStatuses([residentId]);
    const effectiveStatus = statusMap.get(residentId);
    if (!effectiveStatus || effectiveStatus === "Chuyển đi") {
      throw new AppError(
        403,
        "Nhân khẩu đã chuyển đi, quyền truy cập thông tin hộ gia đình cũ đã kết thúc.",
      );
    }
  }

  if (user.failed_login_attempts > 0 || user.locked_until) {
    await clearFailedLogin(user.id);
  }

  debug("login ok", username);
  return {
    token: signToken(user),
    user: toPublicUser(user),
  };
}

export async function saveProfile(userId, profile) {
  const fullName = String(profile?.fullName || "").trim();
  const phone = String(profile?.phone || "").trim();
  const error = validateProfile(fullName, phone);
  if (error) {
    throw new AppError(400, error);
  }

  const user = await updateProfile(userId, {
    fullName,
    phone,
  });
  if (!user) {
    throw new AppError(404, "Tài khoản không tồn tại.");
  }
  return toPublicUser(user);
}

export async function changePassword(userId, input) {
  const currentPassword = input?.currentPassword;
  const newPassword = input?.newPassword;
  const error = validatePasswordChange(currentPassword, newPassword);
  if (error) {
    throw new AppError(400, error);
  }

  const existingUser = await findUserById(userId);
  if (existingUser) {
    if (existingUser.account_status === "PENDING") {
      throw new AppError(
        403,
        "Tài khoản đang chờ Ban quản trị phê duyệt. Vui lòng quay lại sau.",
      );
    }
    if (existingUser.role === "RESIDENT") {
      const residentId = Number(existingUser.resident_id);
      if (!Number.isInteger(residentId) || residentId <= 0) {
        throw new AppError(
          403,
          "Tài khoản chưa gắn với nhân khẩu đang cư trú hợp lệ.",
        );
      }
      const statusMap = await getEffectiveResidencyStatuses([residentId]);
      const effectiveStatus = statusMap.get(residentId);
      if (!effectiveStatus || effectiveStatus === "Chuyển đi") {
        throw new AppError(
          403,
          "Nhân khẩu đã chuyển đi, quyền truy cập thông tin hộ gia đình cũ đã kết thúc.",
        );
      }
    }
  }

  const currentHash =
    existingUser?.password_hash ?? (await findPasswordHash(userId));
  const currentPasswordIsValid = currentHash
    ? await bcrypt.compare(currentPassword, currentHash)
    : false;
  if (!currentPasswordIsValid) {
    throw new AppError(400, "Mật khẩu hiện tại không đúng.");
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await updatePassword(userId, passwordHash, { mustChangePassword: false });
  const updatedUser = await findUserById(userId);
  if (!updatedUser) {
    return null;
  }
  return {
    token: signToken(updatedUser),
    user: toPublicUser(updatedUser),
  };
}
