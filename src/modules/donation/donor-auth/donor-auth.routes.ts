import { Router } from "express";
import * as donorAuthController from "./donor-auth.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorizePrincipal } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { PrincipalType } from "../../../generated/prisma/enums.js";
import {
  donorChangePasswordSchema,
  donorForgotPasswordSchema,
  donorLoginSchema,
  donorRefreshSchema,
  donorRegisterSchema,
  donorResendVerificationSchema,
  donorResetPasswordSchema,
  donorVerifyEmailSchema,
} from "./donor-auth.schema.js";
import { rateLimit } from "../../../common/middlewares/rate-limit.middleware.js";

const router = Router({mergeParams: true});

// Public routes
router.post("/register", validate(donorRegisterSchema), donorAuthController.register);
router.post("/login", validate(donorLoginSchema), donorAuthController.login);
router.post("/refresh", validate(donorRefreshSchema), donorAuthController.refresh);
router.post(
  "/forgot-password",
  validate(donorForgotPasswordSchema),
  rateLimit({ keyPrefix: "password-recovery:donor:forgot", limit: 5, windowSeconds: 900, accountFromBody: true }),
  donorAuthController.forgotPassword,
);
router.post(
  "/reset-password",
  validate(donorResetPasswordSchema),
  rateLimit({ keyPrefix: "password-recovery:donor:reset", limit: 10, windowSeconds: 900 }),
  donorAuthController.resetPassword,
);
router.post(
  "/verify-email",
  validate(donorVerifyEmailSchema),
  rateLimit({ keyPrefix: "email-verification:donor:verify", limit: 10, windowSeconds: 900 }),
  donorAuthController.verifyEmail,
);
router.post(
  "/resend-verification",
  validate(donorResendVerificationSchema),
  rateLimit({ keyPrefix: "email-verification:donor:resend", limit: 5, windowSeconds: 900, accountFromBody: true }),
  donorAuthController.resendVerification,
);

// Protected routes (require DONOR token)
router.use(authenticate);
router.post("/logout", authorizePrincipal(PrincipalType.DONOR), donorAuthController.logout);
router.patch("/change-password", authorizePrincipal(PrincipalType.DONOR), validate(donorChangePasswordSchema), donorAuthController.changePassword);

export default router;