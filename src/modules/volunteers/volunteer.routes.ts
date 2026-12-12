import { Router } from "express";
import { authenticate } from "../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../common/middlewares/authorize.middleware.js";
import { validate } from "../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../generated/prisma/enums.js";
import * as volunteerController from "./volunteer.controller.js";
import {
  applyVolunteerSchema,
  assignVolunteerSchema,
  cancelVolunteerSchema,
  listVolunteersQuerySchema,
  payStipendSchema,
  reviewVolunteerSchema,
  volunteerIdParamsSchema,
} from "./volunteer.schema.js";

const router = Router();

router.post("/apply", validate(applyVolunteerSchema), volunteerController.apply);
router.patch(
  "/:id/cancel",
  validate(volunteerIdParamsSchema, "params"),
  validate(cancelVolunteerSchema),
  volunteerController.cancel,
);

router.patch(
  "/:id/review",
  authenticate,
  authorize(UserRole.ADMIN, UserRole.HR),
  validate(volunteerIdParamsSchema, "params"),
  validate(reviewVolunteerSchema),
  volunteerController.review,
);
router.post(
  "/:id/assign",
  authenticate,
  authorize(UserRole.ADMIN, UserRole.HR, UserRole.PROJECT_MANAGER),
  validate(volunteerIdParamsSchema, "params"),
  validate(assignVolunteerSchema),
  volunteerController.assign,
);
router.post(
  "/:id/pay-stipend",
  authenticate,
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  validate(volunteerIdParamsSchema, "params"),
  validate(payStipendSchema),
  volunteerController.payStipend,
);
router.get(
  "/",
  authenticate,
  authorize(UserRole.ADMIN, UserRole.HR, UserRole.PROJECT_MANAGER),
  validate(listVolunteersQuerySchema, "query"),
  volunteerController.list,
);
router.get(
  "/:id",
  authenticate,
  authorize(UserRole.ADMIN, UserRole.HR, UserRole.PROJECT_MANAGER),
  validate(volunteerIdParamsSchema, "params"),
  volunteerController.getById,
);

export default router;
