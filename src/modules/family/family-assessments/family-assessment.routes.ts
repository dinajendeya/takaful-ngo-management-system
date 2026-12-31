import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { familyIdParamsSchema } from "../families/family.schema.js";
import * as controller from "./family-assessment.controller.js";
import { createAssessmentSchema, updateAssessmentSchema } from "./family-assessment.schema.js";

const router = Router({ mergeParams: true });
router.use(authenticate);

router.post("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), validate(familyIdParamsSchema, "params"), validate(createAssessmentSchema), controller.create);
router.get("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), validate(familyIdParamsSchema, "params"), controller.get);
router.patch("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), validate(familyIdParamsSchema, "params"), validate(updateAssessmentSchema), controller.update);

export default router;
