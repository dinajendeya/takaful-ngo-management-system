import { Router } from "express";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import {
  distributorIdParamsSchema,
  listDistributionsQuerySchema,
  projectIdParamsSchema,
} from "../distributions/distribution.schema.js";
import * as parcelDistributionController from "./parcel-distribution.controller.js";
import { createParcelDistributionSchema } from "./parcel-distribution.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

const router = Router();

router.get(
  "/project/:projectId",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR, UserRole.PROJECT_MANAGER),
  validate(projectIdParamsSchema, "params"),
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
  validate(distributorIdParamsSchema, "params"),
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
  validate(idParamsSchema, "params"),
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

