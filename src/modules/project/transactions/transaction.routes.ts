import { Router } from "express";
import * as transactionController from "./transaction.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";

const router = Router();

router.use(authenticate);

// View project transactions (Admins, Finance Managers, and Project Managers)
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER),
  transactionController.findAll
);

router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER),
  transactionController.findOne
);

// Project transactions are managed through donations, financial allocations, and expenses.

export default router;