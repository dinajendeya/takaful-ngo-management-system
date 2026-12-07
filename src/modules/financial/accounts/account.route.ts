import { Router } from "express";
import * as accountController from "./account.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import {
  createAccountSchema,
  listAccountsQuerySchema,
  updateAccountSchema,
} from "./account.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(listAccountsQuerySchema, "query"),
  accountController.findAll,
);
router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(idParamsSchema, "params"),
  accountController.findOne,
);

router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(createAccountSchema),
  accountController.create,
);
router.patch(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(idParamsSchema, "params"),
  validate(updateAccountSchema),
  accountController.update,
);
router.delete(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(idParamsSchema, "params"),
  accountController.deactivate,
);

export default router;