import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { requireFamilyPasswordChanged } from "../../../common/middlewares/require-family-password-changed.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";
import * as controller from "./family.controller.js";
import { createEmployeeFamilySchema, listFamiliesQuerySchema, updateFamilySchema } from "./family.schema.js";
import familyMemberRoutes from "../family-members/family-member.routes.js";
import familyAssessmentRoutes from "../family-assessments/family-assessment.routes.js";
import familyAuthRoutes from "../family-auth/family-auth.routes.js";

const router = Router();

router.post("/", authenticate, validate(createEmployeeFamilySchema), controller.create);
router.get("/", authenticate, validate(listFamiliesQuerySchema, "query"), controller.list);
router.get("/:id", authenticate, requireFamilyPasswordChanged, validate(idParamsSchema, "params"), controller.get);
router.patch("/:id", authenticate, requireFamilyPasswordChanged, validate(idParamsSchema, "params"), validate(updateFamilySchema), controller.update);
router.patch("/:id/verify", authenticate, requireFamilyPasswordChanged, validate(idParamsSchema, "params"), controller.verify);
router.patch("/:id/reject", authenticate, requireFamilyPasswordChanged, validate(idParamsSchema, "params"), controller.reject);
router.delete("/:id", authenticate, requireFamilyPasswordChanged, validate(idParamsSchema, "params"), controller.remove);

router.use("/", familyAuthRoutes);
router.use("/:familyId/members", familyMemberRoutes);
router.use("/:familyId/assessment", familyAssessmentRoutes);
export default router;