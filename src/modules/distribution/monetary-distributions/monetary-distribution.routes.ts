import { Router } from "express";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as monetaryDistributionController from "./monetary-distribution.controller.js";
import { createMonetaryDistributionSchema } from "./monetary-distribution.schema.js";
import {
  distributorIdParamsSchema,
  listDistributionsQuerySchema,
  projectIdParamsSchema,
} from "../distributions/distribution.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

const router = Router();

router.get(
  "/project/:projectId",
  authorize(
    UserRole.ADMIN,
    UserRole.FINANCE_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ),
  validate(projectIdParamsSchema, "params"),
  validate(listDistributionsQuerySchema, "query"),
  monetaryDistributionController.findByProject,
);
router.get(
  "/distributor/:distributorId",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(distributorIdParamsSchema, "params"),
  validate(listDistributionsQuerySchema, "query"),
  monetaryDistributionController.findByDistributor,
);
router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(idParamsSchema, "params"),
  monetaryDistributionController.findOne,
);
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(listDistributionsQuerySchema, "query"),
  monetaryDistributionController.findAll,
);
router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(createMonetaryDistributionSchema),
  monetaryDistributionController.create,
);

export default router;

