import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as contractController from "./contract.controller.js";
import {
  contractUserParamsSchema,
  createContractSchema,
  listContractsQuerySchema,
} from "./contract.schema.js";

const router = Router();
router.use(authenticate);

router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.HR, UserRole.FINANCE_MANAGER),
  validate(createContractSchema),
  contractController.create,
);
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.HR, UserRole.FINANCE_MANAGER),
  validate(listContractsQuerySchema, "query"),
  contractController.findAll,
);
router.get(
  "/:userId",
  authorize(UserRole.ADMIN, UserRole.HR, UserRole.FINANCE_MANAGER),
  validate(contractUserParamsSchema, "params"),
  contractController.findActive,
);

export default router;
