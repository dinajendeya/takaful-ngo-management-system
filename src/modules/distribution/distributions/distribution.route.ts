import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";
import { authorizeFamilyOrStaff } from "../../family/family-authorization.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as distributionController from "./distribution.controller.js";
import { listDistributionsQuerySchema } from "./distribution.schema.js";
import monetaryDistributionRoutes from "../monetary-distributions/monetary-distribution.routes.js";
import parcelDistributionRoutes from "../parcel-distributions/parcel-distribution.routes.js";

const router = Router();

router.use(authenticate);

router.use("/monetary", monetaryDistributionRoutes);
router.use("/parcels", parcelDistributionRoutes);

const canReadDistributions = authorizeFamilyOrStaff(
  UserRole.ADMIN,
  UserRole.FINANCE_MANAGER,
  UserRole.INVENTORY_MANAGER,
  UserRole.BRANCH_MANAGER,
  UserRole.DISTRIBUTOR,
  UserRole.PROJECT_MANAGER,
);

router.get(
  "/",
  canReadDistributions,
  validate(listDistributionsQuerySchema, "query"),
  distributionController.findAll,
);
router.get(
  "/:id",
  canReadDistributions,
  validate(idParamsSchema, "params"),
  distributionController.findOne,
);

export default router;
