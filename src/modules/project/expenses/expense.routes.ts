import { Router } from "express";
import * as expenseController from "./expense.controller.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js"; 
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";

const router = Router();

router.use(authenticate);

// Project managers can view expenses for their assigned projects only.
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER),
  expenseController.findAll
);

router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER),
  expenseController.findOne
);

// Project managers can post expenses only to their assigned project funds.
router.post(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER),
  expenseController.create
);

export default router;