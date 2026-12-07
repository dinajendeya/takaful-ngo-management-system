import { Router } from "express";
import contractRoutes from "./contracts/contract.route.js";
import paymentRoutes from "./payments/payment.route.js";

const router = Router();

router.use("/contracts", contractRoutes);
router.use("/payments", paymentRoutes);

export default router;
