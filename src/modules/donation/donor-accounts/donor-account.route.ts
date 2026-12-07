import { Router } from "express";
import * as donorAccountController from "./donor-account.controller.js";
import { authorize, authorizePrincipal } from "../../../common/middlewares/authorize.middleware.js";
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
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";

const router = Router({ mergeParams: true });

router.use(authenticate);

router.get(
  "/me/accounts",
  authorizePrincipal(PrincipalType.DONOR),
  validate(listDonorAccountsQuerySchema, "query"),
  donorAccountController.listMyAccounts,
);
router.get(
  "/me/accounts/:accountId",
  authorizePrincipal(PrincipalType.DONOR),
  validate(idParamsSchema, "params"),
  donorAccountController.getMyAccount,
);
router.post(
  "/me/accounts",
  authorizePrincipal(PrincipalType.DONOR),
  validate(createDonorAccountSchema),
  donorAccountController.createMyAccount,
);
router.patch(
  "/me/accounts/:accountId",
  authorizePrincipal(PrincipalType.DONOR),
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
