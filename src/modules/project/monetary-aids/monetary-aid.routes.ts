import { Router } from "express";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as monetaryAidController from "./monetary-aid.controller.js";
import {
  createProjectMonetaryAidSchema,
  projectIdParamsSchema,
  projectMonetaryAidParamsSchema,
  updateProjectMonetaryAidSchema,
} from "./monetary-aid.schema.js";

const router = Router({ mergeParams: true });

router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(projectIdParamsSchema, "params"),
  validate(createProjectMonetaryAidSchema),
  monetaryAidController.create,
);
router.patch(
  "/:aidId/cancel",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(projectMonetaryAidParamsSchema, "params"),
  monetaryAidController.cancel,
);
router.patch(
  "/:aidId",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(projectMonetaryAidParamsSchema, "params"),
  validate(updateProjectMonetaryAidSchema),
  monetaryAidController.update,
);
router.get(
  "/:aidId",
  authorize(
    UserRole.ADMIN,
    UserRole.FINANCE_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ),
  validate(projectMonetaryAidParamsSchema, "params"),
  monetaryAidController.findOne,
);
router.get(
  "/",
  authorize(
    UserRole.ADMIN,
    UserRole.FINANCE_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ),
  validate(projectIdParamsSchema, "params"),
  monetaryAidController.listByProject,
);

export default router;

