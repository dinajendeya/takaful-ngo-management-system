import { Router } from "express";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as monetaryAidController from "./monetary-aid.controller.js";
import { createProjectMonetaryAidSchema, projectIdParamsSchema } from "./monetary-aid.schema.js";

const router = Router({ mergeParams: true });

router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(projectIdParamsSchema, "params"),
  validate(createProjectMonetaryAidSchema),
  monetaryAidController.create,
);
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER),
  validate(projectIdParamsSchema, "params"),
  monetaryAidController.listByProject,
);

export default router;

