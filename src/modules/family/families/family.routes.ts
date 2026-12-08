import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { requireFamilyPasswordChanged } from "../../../common/middlewares/require-family-password-changed.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { authorizeFamilyOrStaff } from "../family-authorization.middleware.js";
import * as controller from "./family.controller.js";
import { createEmployeeFamilySchema, listFamiliesQuerySchema, updateFamilySchema } from "./family.schema.js";
import familyMemberRoutes from "../family-members/family-member.routes.js";
import familyAssessmentRoutes from "../family-assessments/family-assessment.routes.js";
import familyAuthRoutes from "../family-auth/family-auth.routes.js";

const router = Router();

router.post("/", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), validate(createEmployeeFamilySchema), controller.create);
router.get("/", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), validate(listFamiliesQuerySchema, "query"), controller.list);
router.get("/:id", authenticate, authorizeFamilyOrStaff(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(idParamsSchema, "params"), controller.get);
router.patch("/:id", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(idParamsSchema, "params"), validate(updateFamilySchema), controller.update);
router.patch("/:id/verify", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), requireFamilyPasswordChanged, validate(idParamsSchema, "params"), controller.verify);
router.patch("/:id/reject", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), requireFamilyPasswordChanged, validate(idParamsSchema, "params"), controller.reject);
router.delete("/:id", authenticate, authorize(UserRole.ADMIN), requireFamilyPasswordChanged, validate(idParamsSchema, "params"), controller.remove);

router.use("/", familyAuthRoutes);
router.use("/:familyId/members", familyMemberRoutes);
router.use("/:familyId/assessment", familyAssessmentRoutes);
export default router;