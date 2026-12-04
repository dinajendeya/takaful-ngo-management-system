import { Router } from "express";
import * as donationController from "./donation.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { requirePrincipal } from "../../../common/middlewares/require-principle-type.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { PrincipalType } from "../../../common/types/auth-user.js";
import type { Request, Response, NextFunction } from "express";

const router = Router();

router.use(authenticate);

const authorizeDonationReader = (req: Request, res: Response, next: NextFunction) => {
  const user = req.user;
  if (
    user?.principalType === PrincipalType.DONOR
    || (user?.principalType === PrincipalType.USER && user.role === UserRole.ADMIN)
  ) {
    return next();
  }
  return res.status(403).json({ success: false, message: "Forbidden" });
};

// Donor portal
router.post("/", requirePrincipal(PrincipalType.DONOR), donationController.create);
router.get("/my-donations", requirePrincipal(PrincipalType.DONOR), donationController.findMyDonations);
router.patch("/:id/cancel", requirePrincipal(PrincipalType.DONOR), donationController.cancel);

// Admin Portal
router.get("/", authorize(UserRole.ADMIN), donationController.findAll);
router.get("/donor/:donorId", authorize(UserRole.ADMIN), donationController.findDonorDonationsByAdmin);
router.get("/:id", authorizeDonationReader, donationController.findOne);

// Inventory Manager View
router.get("/inventory/donations", authorize(UserRole.INVENTORY_MANAGER, UserRole.ADMIN), donationController.findInventoryDonations);

// Finance Manager View
router.get("/financial/donations", authorize(UserRole.FINANCE_MANAGER, UserRole.ADMIN), donationController.findFinancialDonations);

router.patch(
  "/:id/receive/financial",
  authorize(UserRole.FINANCE_MANAGER, UserRole.ADMIN),
  donationController.receiveFinancial,
);
router.patch(
  "/:id/receive/inventory",
  authorize(UserRole.INVENTORY_MANAGER, UserRole.ADMIN),
  donationController.receiveInventory,
);

export default router;