import { Router } from "express";
import * as accountController from "./account.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";

const router = Router();
router.use(authenticate);

router.get("/", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), accountController.findAll);
router.get("/:id", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), accountController.findOne);

router.post("/", authorize(UserRole.ADMIN , UserRole.FINANCE_MANAGER), accountController.create);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), accountController.update);
router.delete("/:id", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), accountController.deactivate);

export default router;