import jwt from "jsonwebtoken";
import { findUserById, toPublicUser } from "../repositories/userRepository.js";

const SECRET = process.env.JWT_SECRET || "se09-dev-only-not-for-production";

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      username: user.username,
    },
    SECRET,
    {
      expiresIn: "12h",
    },
  );
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Chưa đăng nhập.",
    });
  }

  try {
    const payload = jwt.verify(token, SECRET);
    const user = await findUserById(payload.sub);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Tài khoản không còn hiệu lực.",
      });
    }

    req.user = toPublicUser(user);
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Phiên đăng nhập không hợp lệ.",
    });
  }
}

export const STAFF_ROLES = ["ADMIN", "ACCOUNTANT", "TREASURER", "BQT"];

export function requireStaff(req, res, next) {
  if (!STAFF_ROLES.includes(req.user?.role)) {
    return res.status(403).json({
      success: false,
      message: "Cư dân không được vào màn hình này.",
    });
  }
  return next();
}

export function requireRoles(
  allowedRoles,
  message = "Bạn không có quyền thực hiện thao tác này.",
) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user?.role)) {
      return res.status(403).json({
        success: false,
        message,
      });
    }
    return next();
  };
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Chỉ quản trị viên được thao tác tài khoản.",
    });
  }
  return next();
}
