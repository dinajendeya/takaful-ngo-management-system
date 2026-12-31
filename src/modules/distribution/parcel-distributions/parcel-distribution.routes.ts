import { Router } from "express";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as parcelDistributionController from "./parcel-distribution.controller.js";
import { createParcelDistributionSchema } from "./parcel-distribution.schema.js";

const router = Router();

router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR),
  validate(createParcelDistributionSchema),
  parcelDistributionController.create,
);

export default router;

