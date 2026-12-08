import { Router } from "express";
import * as projectController from "./project.controller.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js"; 
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { createProjectSchema, listProjectsQuerySchema, updateProjectSchema } from "./project.schema.js";
import monetaryAidRoutes from "../monetary-aids/monetary-aid.routes.js";
import parcelAidRoutes from "../parcel-aids/parcel-aid.routes.js";
import * as parcelAidController from "../parcel-aids/parcel-aid.controller.js";
import {
  projectParcelParamsSchema,
  projectParcelsParamsSchema,
} from "../parcel-aids/parcel-aid.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";
const router = Router();

// Anyone can view projects
router.get("/", validate(listProjectsQuerySchema, "query"), projectController.findAll);
router.get("/:id", validate(idParamsSchema, "params"), projectController.findOne);

router.use(authenticate);

// Only Admins and Branch Managers can create/edit
router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER),
  validate(createProjectSchema),
  projectController.create,
);
router.patch(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER),
  validate(idParamsSchema, "params"),
  validate(updateProjectSchema),
  projectController.update,
);
router.patch(
  "/:id/cancel",
  authorize(UserRole.ADMIN),
  validate(idParamsSchema, "params"),
  projectController.cancel,
);
router.use("/:projectId/monetary-aids", monetaryAidRoutes);
router.use("/:projectId/parcel-aids", parcelAidRoutes);
router.get(
  "/:projectId/project-parcels",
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
  "/:projectId/parcels/:parcelTemplateId",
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
  "/:projectId/parcels/:parcelTemplateId/cancel",
  authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER),
  validate(projectParcelParamsSchema, "params"),
  parcelAidController.cancel,
);

export default router;