import { Router } from "express";
import * as projectController from "./project.controller.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js"; 
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import * as monetaryAidController from "../monetary-aids/monetary-aid.controller.js";
import {
  createProjectMonetaryAidSchema,
  projectIdParamsSchema,
} from "../monetary-aids/monetary-aid.schema.js";

const router = Router();

// Anyone can view projects
router.get("/", projectController.findAll);
router.get("/:id", projectController.findOne);

router.use(authenticate);

// Only Admins and Branch Managers can create/edit
router.post("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), projectController.create);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), projectController.update);
router.patch("/:id/cancel", authorize(UserRole.ADMIN), projectController.cancel);
router.post(
  "/:id/monetary-aids",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(projectIdParamsSchema, "params"),
  validate(createProjectMonetaryAidSchema),
  monetaryAidController.create,
);
router.get(
  "/:id/monetary-aids",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER),
  validate(projectIdParamsSchema, "params"),
  monetaryAidController.listByProject,
);
router.get(
  "/:projectId/project-parcels",
  authorize(
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.INVENTORY_MANAGER,
    UserRole.PROJECT_MANAGER,
  ),
  projectController.getProjectParcels,
);
router.get(
  "/:id/parcels/:parcelId",
  authorize(
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.INVENTORY_MANAGER,
    UserRole.PROJECT_MANAGER,
  ),
  projectController.getParcel,
);
router.patch("/:id/parcels/:parcelId/cancel", authorize(UserRole.ADMIN), projectController.cancelParcel);

export default router;