import { Router } from "express";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as parcelAidController from "./parcel-aid.controller.js";
import {
  createParcelAidSchema,
  projectParcelAidParamsSchema,
  projectParcelsParamsSchema,
  updateParcelAidSchema,
} from "./parcel-aid.schema.js";

const router = Router({ mergeParams: true });

router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER),
  validate(projectParcelsParamsSchema, "params"),
  validate(createParcelAidSchema),
  parcelAidController.create,
);
router.patch(
  "/:aidId/cancel",
  authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER),
  validate(projectParcelAidParamsSchema, "params"),
  parcelAidController.cancelAid,
);
router.patch(
  "/:aidId",
  authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER),
  validate(projectParcelAidParamsSchema, "params"),
  validate(updateParcelAidSchema),
  parcelAidController.update,
);
router.get(
  "/:parcelAidId",
  authorize(
    UserRole.ADMIN,
    UserRole.INVENTORY_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ),
  validate(projectParcelAidParamsSchema, "params"),
  parcelAidController.findAid,
);
router.get(
  "/",
  authorize(
    UserRole.ADMIN,
    UserRole.INVENTORY_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ),
  validate(projectParcelsParamsSchema, "params"),
  parcelAidController.listByProject,
);

export default router;

