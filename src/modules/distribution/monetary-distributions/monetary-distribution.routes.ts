import { Router } from "express";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as monetaryDistributionController from "./monetary-distribution.controller.js";
import {
  createMonetaryDistributionSchema,
  monetaryDistributionDistributorParamsSchema,
  monetaryDistributionIdParamsSchema,
  monetaryDistributionProjectParamsSchema,
} from "./monetary-distribution.schema.js";
import { listDistributionsQuerySchema } from "../distributions/distribution.schema.js";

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
  validate(monetaryDistributionProjectParamsSchema, "params"),
  validate(listDistributionsQuerySchema, "query"),
  monetaryDistributionController.findByProject,
);
router.get(
  "/distributor/:distributorId",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(monetaryDistributionDistributorParamsSchema, "params"),
  validate(listDistributionsQuerySchema, "query"),
  monetaryDistributionController.findByDistributor,
);
router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(monetaryDistributionIdParamsSchema, "params"),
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

