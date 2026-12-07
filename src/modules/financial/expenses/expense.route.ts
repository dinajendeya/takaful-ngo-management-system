import { Router } from "express";
import * as expenseController from "./expense.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import {
  createExpenseSchema,
  listExpensesQuerySchema,
  updateExpenseSchema,
} from "./expense.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(listExpensesQuerySchema, "query"),
  expenseController.findAll,
);
router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(idParamsSchema, "params"),
  expenseController.findOne,
);

router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(createExpenseSchema),
  expenseController.create,
);
router.patch(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(idParamsSchema, "params"),
  validate(updateExpenseSchema),
  expenseController.update,
);

export default router;