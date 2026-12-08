import { Router } from "express";
import {
  createApartment,
  deleteApartment,
  getApartments,
  updateApartment,
} from "../handlers/apartmentHandlers.js";
import {
  requireAuth,
  requireStaff,
  requireRoles,
} from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireStaff);
router.use((req, res, next) =>
  req.method === "GET"
    ? next()
    : requireRoles(["ADMIN", "BQT"])(req, res, next),
);
router.post("/", createApartment);
router.get("/", getApartments);
router.put("/:id", updateApartment);
router.delete("/:id", deleteApartment);

export default router;
