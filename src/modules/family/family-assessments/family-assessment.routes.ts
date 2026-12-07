import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { requireFamilyPasswordChanged } from "../../../common/middlewares/require-family-password-changed.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";
import * as controller from "./family-assessment.controller.js";
import { createAssessmentSchema, updateAssessmentSchema } from "./family-assessment.schema.js";

const router = Router({ mergeParams: true });

router.post("/", authenticate, requireFamilyPasswordChanged, validate(idParamsSchema, "params"), validate(createAssessmentSchema), controller.create);
router.get("/", authenticate, requireFamilyPasswordChanged, validate(idParamsSchema, "params"), controller.get);
router.patch("/", authenticate, requireFamilyPasswordChanged, validate(idParamsSchema, "params"), validate(updateAssessmentSchema), controller.update);

export default router;
