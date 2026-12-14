import { Router } from "express";
import {
  changePassword,
  currentUser,
  login,
  saveProfile,
} from "../handlers/authHandlers.js";
import {
  getMyResidence,
  registerResidentAccount,
} from "../handlers/residentAccountHandlers.js";
import { listApartments } from "../../repositories/apartmentRepository.js";
import {
  requireAuth,
  requirePasswordChanged,
} from "../../middlewares/auth.js";
import { createRateLimiter } from "../../middlewares/rateLimit.js";

const loginRateLimit = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 20,
  message: "Đăng nhập quá nhiều lần từ thiết bị này. Vui lòng thử lại sau 5 phút.",
});
const registerRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Gửi yêu cầu đăng ký quá nhiều lần. Vui lòng thử lại sau 15 phút.",
});
const passwordRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: (req) =>
    req.user?.id ? `user:${req.user.id}` : req.ip || req.socket?.remoteAddress || "unknown",
  message: "Đổi mật khẩu quá nhiều lần. Vui lòng thử lại sau 15 phút.",
});

const router = Router();
router.post("/login", loginRateLimit, login);
router.post("/register-resident", registerRateLimit, registerResidentAccount);
router.get("/me", requireAuth, currentUser);
router.get("/residence", requireAuth, requirePasswordChanged, getMyResidence);
router.get("/building-map", requireAuth, requirePasswordChanged, async (_req, res, next) => {
  try {
    const rows = await listApartments();
    res.json({
      apartments: rows.map((r) => ({
        id: r.id,
        roomNumber: r.roomNumber ?? r.room_number,
        area: Number(r.area) || 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});
router.patch("/profile", requireAuth, requirePasswordChanged, saveProfile);
router.post("/password", requireAuth, passwordRateLimit, changePassword);

export default router;
