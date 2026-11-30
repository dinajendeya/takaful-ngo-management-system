import { Router } from "express";
import * as donorController from "./donor.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { requirePrincipal } from "../../../common/middlewares/require-principle-type.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { PrincipalType } from "../../../common/types/auth-user.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import {
  accountIdParamsSchema,
  adminCreateDonorSchema,
  closeDonorAccountSchema,
  createDonorAccountSchema,
  donorAccountParamsSchema,
  updateDonorAccountSchema,
} from "./donor.schema.js";

const router = Router();

router.use(authenticate);

// ── Donor Portal Routes (DONOR principal only) ───────────────────
router.get("/me/accounts", requirePrincipal(PrincipalType.DONOR), donorController.listMyAccounts);
router.post("/me/accounts", requirePrincipal(PrincipalType.DONOR), validate(createDonorAccountSchema), donorController.createMyAccount);
router.patch("/me/accounts/:accountId", requirePrincipal(PrincipalType.DONOR), validate(accountIdParamsSchema, "params"), validate(closeDonorAccountSchema), donorController.closeMyAccount);
router.get("/me", requirePrincipal(PrincipalType.DONOR), donorController.getMyProfile);
router.patch("/me", requirePrincipal(PrincipalType.DONOR), donorController.updateMyProfile);

// ensure it's an internal USER, AND they have the right role
router.post("/", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), validate(adminCreateDonorSchema), donorController.adminCreateDonor);
router.get("/", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), donorController.listAllDonors);
router.get("/:id/accounts", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), donorController.listAccountsForDonor);
router.patch("/:id/accounts/:accountId", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), validate(donorAccountParamsSchema, "params"), validate(updateDonorAccountSchema), donorController.updateDonorAccount);
router.get("/:id", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), donorController.getDonorById);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), donorController.adminUpdateDonor);

export default router;