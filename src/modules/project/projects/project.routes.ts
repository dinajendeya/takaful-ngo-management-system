import { Router } from "express";
import * as projectController from "./project.controller.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js"; 
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import monetaryAidRoutes from "../monetary-aids/monetary-aid.routes.js";
import parcelAidRoutes from "../parcel-aids/parcel-aid.routes.js";

const router = Router();

// Anyone can view projects
router.get("/", projectController.findAll);
router.get("/:id", projectController.findOne);

router.use(authenticate);

// Only Admins and Branch Managers can create/edit
router.post("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), projectController.create);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), projectController.update);
router.patch("/:id/cancel", authorize(UserRole.ADMIN), projectController.cancel);
router.use("/:projectId/monetary-aids", monetaryAidRoutes);
router.use("/:projectId", parcelAidRoutes);

export default router;