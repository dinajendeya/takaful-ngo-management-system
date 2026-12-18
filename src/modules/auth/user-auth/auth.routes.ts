import { Router } from "express";
import { PrincipalType } from "../../../common/types/auth-user.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorizePrincipal } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import * as authController from "./auth.controller.js";
import { changePasswordSchema, loginSchema, logoutSchema, refreshSchema } from "./auth.schema.js";

const router = Router();
const requireUserPrincipal = authorizePrincipal(PrincipalType.USER);

// public routes
router.post("/login", validate(loginSchema), authController.login);
router.post("/refresh", validate(refreshSchema), authController.refresh);

// only allowed for authenticated users
router.use(authenticate);
router.post("/logout", requireUserPrincipal, validate(logoutSchema), authController.logout);
router.get("/me", requireUserPrincipal, authController.me);
router.patch("/change-password", requireUserPrincipal, validate(changePasswordSchema), authController.changePassword);

export default router;
