import { Router } from "express";
import * as distributionController from "./distribution.controller.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js"; 
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import {
  createDistributionSchema,
  createMonetaryDistributionSchema,
  distributionIdParamsSchema,
  distributionProjectParamsSchema,
  listDistributionsQuerySchema,
} from "./distribution.schema.js";

const router = Router();

router.use(authenticate);

router.get(
  "/monetary",
  authorize(
    UserRole.ADMIN,
    UserRole.FINANCE_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ),
  validate(listDistributionsQuerySchema, "query"),
  distributionController.findMonetary,
);
router.get(
  "/inventory",
  authorize(
    UserRole.ADMIN,
    UserRole.INVENTORY_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ),
  validate(listDistributionsQuerySchema, "query"),
  distributionController.findInventory,
);
router.get(
  "/project/:projectId",
  authorize(UserRole.ADMIN, UserRole.PROJECT_MANAGER),
  validate(distributionProjectParamsSchema, "params"),
  validate(listDistributionsQuerySchema, "query"),
  distributionController.findProjectDistributions,
);
router.get(
  "/",
  authorize(
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ),
  validate(listDistributionsQuerySchema, "query"),
  distributionController.findAll,
);
router.get(
  "/:id",
  authorize(
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ),
  validate(distributionIdParamsSchema, "params"),
  distributionController.findOne,
);

router.post(
  "/inventory",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(createDistributionSchema),
  distributionController.create,
);
router.post(
  "/monetary",
  authorize(
    UserRole.ADMIN,
    UserRole.FINANCE_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
  ),
  validate(createMonetaryDistributionSchema),
  distributionController.createMonetary,
);

export default router;