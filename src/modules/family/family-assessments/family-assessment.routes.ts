import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { requireFamilyPasswordChanged } from "../../../common/middlewares/require-family-password-changed.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { authorizeFamilyOrStaff } from "../family-authorization.middleware.js";
import { familyIdParamsSchema } from "../families/family.schema.js";
import * as controller from "./family-assessment.controller.js";
import { createAssessmentSchema, updateAssessmentSchema } from "./family-assessment.schema.js";

const router = Router({ mergeParams: true });

router.post("/", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(familyIdParamsSchema, "params"), validate(createAssessmentSchema), controller.create);
router.get("/", authenticate, authorizeFamilyOrStaff(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(familyIdParamsSchema, "params"), controller.get);
router.patch("/", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(familyIdParamsSchema, "params"), validate(updateAssessmentSchema), controller.update);

export default router;
