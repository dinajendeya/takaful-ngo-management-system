import { Router } from "express";
import * as transactionController from "./transaction.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import {
  createAdjustmentSchema,
  createAllocationSchema,
  createTransferSchema,
  listTransactionsQuerySchema,
} from "./transaction.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

const router = Router();
router.use(authenticate);

// Project managers see only their assigned projects' funding and expense entries.
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER),
  validate(listTransactionsQuerySchema, "query"),
  transactionController.findAll,
);
router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER),
  validate(idParamsSchema, "params"),
  transactionController.findOne,
);

router.post(
  "/transfer",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER),
  validate(createTransferSchema),
  transactionController.createTransfer,
);
router.post(
  "/allocation",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(createAllocationSchema),
  transactionController.createAllocation,
);
router.post(
  "/adjustment",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(createAdjustmentSchema),
  transactionController.createAdjustment,
);

export default router;