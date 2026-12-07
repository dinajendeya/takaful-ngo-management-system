import { Router } from "express";
import * as fundController from "./fund.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { listProjectFundsQuerySchema } from "./fund.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

const router = Router();

router.use(authenticate);

// View project funds (Admins, Finance Managers, and assigned Project Managers)
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER),
  validate(listProjectFundsQuerySchema, "query"),
  fundController.findAll
);

router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER),
  validate(idParamsSchema, "params"),
  fundController.findOne
);

// Funds are created by designated donations or financial allocations.

export default router;