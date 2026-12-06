import { Router } from "express";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as parcelAidController from "./parcel-aid.controller.js";
import { projectParcelParamsSchema, projectParcelsParamsSchema } from "./parcel-aid.schema.js";

const router = Router({ mergeParams: true });

router.get(
  "/",
  authorize(
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.INVENTORY_MANAGER,
    UserRole.PROJECT_MANAGER,
  ),
  validate(projectParcelsParamsSchema, "params"),
  parcelAidController.findAll,
);
router.get(
  "/:parceId",
  authorize(
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.INVENTORY_MANAGER,
    UserRole.PROJECT_MANAGER,
  ),
  validate(projectParcelParamsSchema, "params"),
  parcelAidController.findOne,
);
router.patch(
  "/:parcelId/cancel",
  authorize(UserRole.ADMIN),
  validate(projectParcelParamsSchema, "params"),
  parcelAidController.cancel,
);

export default router;

