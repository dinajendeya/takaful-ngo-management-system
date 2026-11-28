import { Router } from "express";
import * as expenseController from "./expense.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";

const router = Router();
router.use(authenticate);

router.get("/", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), expenseController.findAll);
router.get("/:id", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), expenseController.findOne);

router.post("/", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), expenseController.create);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER), expenseController.update);

export default router;