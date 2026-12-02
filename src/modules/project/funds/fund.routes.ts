import { Router } from "express";
import * as fundController from "./fund.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";

const router = Router();

router.use(authenticate);

// View funds (Admins, Finance Managers, and Project Managers)
router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER),
  fundController.findAll
);

router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.BRANCH_MANAGER),
  fundController.findOne
);

// Note: There are no POST/PATCH routes for ProjectFund.
// Funds are created and modified automatically by Donations and Financial Allocations.

export default router;