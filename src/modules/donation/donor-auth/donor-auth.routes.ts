import { Router } from "express";
import * as donorAuthController from "./donor-auth.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorizePrincipal } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { PrincipalType } from "../../../generated/prisma/enums.js";
import { donorChangePasswordSchema, donorLoginSchema, donorRefreshSchema, donorRegisterSchema } from "./donor-auth.schema.js";

const router = Router();

// Public routes
router.post("/register", validate(donorRegisterSchema), donorAuthController.register);
router.post("/login", validate(donorLoginSchema), donorAuthController.login);
router.post("/refresh", validate(donorRefreshSchema), donorAuthController.refresh);

// Protected routes (require DONOR token)
router.use(authenticate);
router.post("/logout", authorizePrincipal(PrincipalType.DONOR), donorAuthController.logout);
router.get("/me", authorizePrincipal(PrincipalType.DONOR), donorAuthController.me);
router.patch("/change-password", authorizePrincipal(PrincipalType.DONOR), validate(donorChangePasswordSchema), donorAuthController.changePassword);

export default router;