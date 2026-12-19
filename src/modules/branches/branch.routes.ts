import { Router } from "express";
import { authenticate } from "../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../common/middlewares/authorize.middleware.js";
import { validate } from "../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../generated/prisma/enums.js";
import * as branchController from "./branch.controller.js";
import { createBranchSchema, listBranchesQuerySchema, updateBranchSchema } from "./branch.schema.js";
import { idParamsSchema } from "../../common/schemas/common.schema.js";

const router = Router();

router.use(authenticate);

router.post("/", authorize(UserRole.ADMIN), validate(createBranchSchema), branchController.create);
router.get("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), validate(listBranchesQuerySchema, "query"), branchController.findAll);
router.get("/:id/statistics", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), validate(idParamsSchema, "params"), branchController.statistics);
router.get("/:id", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), validate(idParamsSchema, "params"), branchController.findOne);
router.patch("/:id", authorize(UserRole.ADMIN), validate(idParamsSchema, "params"), validate(updateBranchSchema), branchController.update);
router.patch("/:id/activate", authorize(UserRole.ADMIN), validate(idParamsSchema, "params"), branchController.activate);
router.patch("/:id/deactivate", authorize(UserRole.ADMIN), validate(idParamsSchema, "params"), branchController.deactivate);

export default router;