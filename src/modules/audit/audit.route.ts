import { Router } from "express";
import { authenticate } from "../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../common/middlewares/authorize.middleware.js";
import { validate } from "../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../generated/prisma/enums.js";
import * as auditController from "./audit.controller.js";
import { listAuditsQuerySchema } from "./audit.schema.js";

const router = Router();

router.get(
  "/",
  authenticate,
  authorize(
    UserRole.ADMIN,
    UserRole.FINANCE_MANAGER,
    UserRole.INVENTORY_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.PROJECT_MANAGER,
  ),
  validate(listAuditsQuerySchema, "query"),
  auditController.findAll,
);

export default router;
