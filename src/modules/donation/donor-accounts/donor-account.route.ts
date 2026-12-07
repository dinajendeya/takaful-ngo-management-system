import { Router } from "express";
import * as donorAccountController from "./donor-account.controller.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { requirePrincipal } from "../../../common/middlewares/require-principle-type.middleware.js";
import { PrincipalType } from "../../../common/types/auth-user.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import {
  closeDonorAccountSchema,
  createDonorAccountSchema,
  donorAccountParamsSchema,
  listDonorAccountsQuerySchema,
  updateDonorAccountSchema,
} from "./donor-account.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

const router = Router({ mergeParams: true });

router.get(
  "/me/accounts",
  requirePrincipal(PrincipalType.DONOR),
  validate(listDonorAccountsQuerySchema, "query"),
  donorAccountController.listMyAccounts,
);
router.get(
  "/me/accounts/:accountId",
  requirePrincipal(PrincipalType.DONOR),
  validate(idParamsSchema, "params"),
  donorAccountController.getMyAccount,
);
router.post(
  "/me/accounts",
  requirePrincipal(PrincipalType.DONOR),
  validate(createDonorAccountSchema),
  donorAccountController.createMyAccount,
);
router.patch(
  "/me/accounts/:accountId",
  requirePrincipal(PrincipalType.DONOR),
  validate(idParamsSchema, "params"),
  validate(closeDonorAccountSchema),
  donorAccountController.closeMyAccount,
);
router.get(
  "/:donorId/accounts",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(idParamsSchema, "params"),
  validate(listDonorAccountsQuerySchema, "query"),
  donorAccountController.listAccountsForDonor,
);
router.get(
  "/:donorId/accounts/:accountId",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(donorAccountParamsSchema, "params"),
  donorAccountController.getAccountForDonor,
);
router.patch(
  "/:donorId/accounts/:accountId",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(donorAccountParamsSchema, "params"),
  validate(updateDonorAccountSchema),
  donorAccountController.updateDonorAccount,
);

export default router;
