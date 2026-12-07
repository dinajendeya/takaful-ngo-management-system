import { Router } from "express";
import * as donationController from "./donation.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { requirePrincipal } from "../../../common/middlewares/require-principle-type.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { PrincipalType } from "../../../common/types/auth-user.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { createDonationSchema, listDonationsQuerySchema, receiveFinancialSchema, receiveInventorySchema } from "./donation.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";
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
router.post("/", requirePrincipal(PrincipalType.DONOR), validate(createDonationSchema), donationController.create);
router.get("/my-donations", requirePrincipal(PrincipalType.DONOR), validate(listDonationsQuerySchema, "query"), donationController.findMyDonations);
router.patch("/:id/cancel", requirePrincipal(PrincipalType.DONOR), validate(idParamsSchema, "params"), donationController.cancel);

// Admin Portal
router.get("/", authorize(UserRole.ADMIN), validate(listDonationsQuerySchema, "query"), donationController.findAll);
router.get("/donor/:donorId", authorize(UserRole.ADMIN), validate(idParamsSchema, "params"), validate(listDonationsQuerySchema, "query"), donationController.findDonorDonationsByAdmin);
router.get("/:id", authorizeDonationReader, validate(idParamsSchema, "params"), donationController.findOne);

// Inventory Manager View
router.get("/inventory/donations", authorize(UserRole.INVENTORY_MANAGER, UserRole.ADMIN), validate(listDonationsQuerySchema, "query"), donationController.findInventoryDonations);

// Finance Manager View
router.get("/financial/donations", authorize(UserRole.FINANCE_MANAGER, UserRole.ADMIN), validate(listDonationsQuerySchema, "query"), donationController.findFinancialDonations);

router.patch(
  "/:id/receive/financial",
  authorize(UserRole.FINANCE_MANAGER, UserRole.ADMIN),
  validate(idParamsSchema, "params"),
  validate(receiveFinancialSchema),
  donationController.receiveFinancial,
);
router.patch(
  "/:id/receive/inventory",
  authorize(UserRole.INVENTORY_MANAGER, UserRole.ADMIN),
  validate(idParamsSchema, "params"),
  validate(receiveInventorySchema),
  donationController.receiveInventory,
);

export default router;