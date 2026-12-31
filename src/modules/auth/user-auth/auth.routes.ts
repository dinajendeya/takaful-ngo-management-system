import { Router } from "express";
import { PrincipalType } from "../../../common/types/auth-user.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorizePrincipal } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import * as authController from "./auth.controller.js";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  logoutSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  refreshSchema,
} from "./auth.schema.js";
import { rateLimit } from "../../../common/middlewares/rate-limit.middleware.js";

const router = Router();
const requireUserPrincipal = authorizePrincipal(PrincipalType.USER);

// public routes
router.post("/login", validate(loginSchema), authController.login);
router.post("/refresh", validate(refreshSchema), authController.refresh);
router.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  rateLimit({ keyPrefix: "password-recovery:user:forgot", limit: 5, windowSeconds: 900, accountFromBody: true }),
  authController.forgotPassword,
);
router.post(
  "/reset-password",
  validate(resetPasswordSchema),
  rateLimit({ keyPrefix: "password-recovery:user:reset", limit: 10, windowSeconds: 900 }),
  authController.resetPassword,
);
router.post(
  "/verify-email",
  validate(verifyEmailSchema),
  rateLimit({ keyPrefix: "email-verification:user:verify", limit: 10, windowSeconds: 900 }),
  authController.verifyEmail,
);
router.post(
  "/resend-verification",
  validate(resendVerificationSchema),
  rateLimit({ keyPrefix: "email-verification:user:resend", limit: 5, windowSeconds: 900, accountFromBody: true }),
  authController.resendVerification,
);

// only allowed for authenticated users
router.use(authenticate);
router.post("/logout", requireUserPrincipal, validate(logoutSchema), authController.logout);
router.get("/me", requireUserPrincipal, authController.me);
router.patch("/change-password", requireUserPrincipal, validate(changePasswordSchema), authController.changePassword);

export default router;
