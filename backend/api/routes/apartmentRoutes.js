import { Router } from "express";
import {
  createApartment,
  getApartments,
} from "../handlers/apartmentHandlers.js";
import { getApartmentPaymentHistory } from "../handlers/paymentHandlers.js";
import { requireAuth, requireStaff } from "../../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireStaff);
router.post("/", createApartment);
router.get("/", getApartments);
router.get("/:id/payments", getApartmentPaymentHistory);

export default router;

