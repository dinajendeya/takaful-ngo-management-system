import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as monetaryDistributionController from "./monetary-distribution.controller.js";
import { createMonetaryDistributionSchema } from "./monetary-distribution.schema.js";

const router = Router();

router.use(authenticate);

router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(createMonetaryDistributionSchema),
  monetaryDistributionController.create,
);

export default router;

