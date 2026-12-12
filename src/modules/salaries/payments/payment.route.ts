import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as paymentController from "./payment.controller.js";
import {
  generatePayrollSchema,
  listPaymentsQuerySchema,
  paySalarySchema,
  updatePendingPaymentSchema,
} from "./payment.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

const router = Router();
router.use(authenticate);

router.post(
  "/generate",
  authorize(UserRole.ADMIN, UserRole.HR, UserRole.FINANCE_MANAGER),
  validate(generatePayrollSchema),
  paymentController.generatePayroll,
);
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.HR, UserRole.FINANCE_MANAGER),
  validate(listPaymentsQuerySchema, "query"),
  paymentController.findAll,
);
router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.HR, UserRole.FINANCE_MANAGER),
  validate(idParamsSchema, "params"),
  paymentController.findOne,
);
router.patch(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(idParamsSchema, "params"),
  validate(updatePendingPaymentSchema),
  paymentController.updatePending,
);
router.patch(
  "/:id/pay",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(idParamsSchema, "params"),
  validate(paySalarySchema),
  paymentController.pay,
);

export default router;
