import { Router } from "express";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { listDistributionsQuerySchema } from "../distributions/distribution.schema.js";
import * as parcelDistributionController from "./parcel-distribution.controller.js";
import {
  createParcelDistributionSchema,
  parcelDistributionDistributorParamsSchema,
  parcelDistributionIdParamsSchema,
  parcelDistributionProjectParamsSchema,
} from "./parcel-distribution.schema.js";

const router = Router();

router.get(
  "/project/:projectId",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR, UserRole.PROJECT_MANAGER),
  validate(parcelDistributionProjectParamsSchema, "params"),
  validate(listDistributionsQuerySchema, "query"),
  parcelDistributionController.findByProject,
);
router.get(
  "/distributor/:distributorId",
  authorize(
    UserRole.ADMIN,
    UserRole.INVENTORY_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
  ),
  validate(parcelDistributionDistributorParamsSchema, "params"),
  validate(listDistributionsQuerySchema, "query"),
  parcelDistributionController.findByDistributor,
);
router.get(
  "/:id",
  authorize(
    UserRole.ADMIN,
    UserRole.INVENTORY_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
  ),
  validate(parcelDistributionIdParamsSchema, "params"),
  parcelDistributionController.findOne,
);
router.get(
  "/",
  authorize(
    UserRole.ADMIN,
    UserRole.INVENTORY_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
  ),
  validate(listDistributionsQuerySchema, "query"),
  parcelDistributionController.findAll,
);
router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(createParcelDistributionSchema),
  parcelDistributionController.create,
);

export default router;

