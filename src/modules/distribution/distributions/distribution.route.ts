import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as distributionController from "./distribution.controller.js";
import monetaryDistributionRoutes from "../monetary-distributions/monetary-distribution.routes.js";
import parcelDistributionRoutes from "../parcel-distributions/parcel-distribution.routes.js";
import {
  distributionDistributorParamsSchema,
  distributionProjectParamsSchema,
  listDistributionsQuerySchema,
} from "./distribution.schema.js";

const router = Router();

router.use(authenticate);

router.get(
  "/project/:projectId",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR, UserRole.PROJECT_MANAGER),
  validate(distributionProjectParamsSchema, "params"),
  validate(listDistributionsQuerySchema, "query"),
  distributionController.findByProject,
);
router.get(
  "/distributor/:distributorId",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(distributionDistributorParamsSchema, "params"),
  validate(listDistributionsQuerySchema, "query"),
  distributionController.findByDistributor,
);
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(listDistributionsQuerySchema, "query"),
  distributionController.findAll,
);

router.use("/monetary", monetaryDistributionRoutes);
router.use("/parcels", parcelDistributionRoutes);

export default router;

