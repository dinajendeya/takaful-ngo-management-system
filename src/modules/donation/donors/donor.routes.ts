import { Router } from "express";
import * as donorController from "./donor.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize, authorizePrincipal } from "../../../common/middlewares/authorize.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { PrincipalType } from "../../../common/types/auth-user.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { adminCreateDonorSchema, adminUpdateDonorSchema, listDonorsQuerySchema, updateDonorProfileSchema } from "./donor.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";
import donorAccountRoutes from "../donor-accounts/donor-account.route.js";
import donorAuth from "../donor-auth/donor-auth.routes.js";

const router = Router();

router.use("/", donorAuth);

router.use(authenticate);

// Donor Portal Routes (DONOR principal only)
router.get("/me", authorizePrincipal(PrincipalType.DONOR), donorController.getMyProfile);
router.patch("/me", authorizePrincipal(PrincipalType.DONOR), validate(updateDonorProfileSchema), donorController.updateMyProfile);

// ensure it's an internal USER, AND they have the right role
router.post("/", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), validate(adminCreateDonorSchema), donorController.adminCreateDonor);
router.get("/", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), validate(listDonorsQuerySchema, "query"), donorController.listAllDonors);
router.get("/:id", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), validate(idParamsSchema, "params"), donorController.getDonorById);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), validate(idParamsSchema, "params"), validate(adminUpdateDonorSchema), donorController.adminUpdateDonor);

router.use("/", donorAccountRoutes);

export default router;