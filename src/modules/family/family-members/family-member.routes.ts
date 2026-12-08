import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { requireFamilyPasswordChanged } from "../../../common/middlewares/require-family-password-changed.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { authorizeFamilyOrStaff } from "../family-authorization.middleware.js";
import * as controller from "./family-member.controller.js";
import { createFamilyMemberSchema, listFamilyMembersQuerySchema, updateFamilyMemberSchema, paramsSchema, memberParamsSchema } from "./family-member.schema.js";

const router = Router({ mergeParams: true });

router.post("/", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(paramsSchema, "params"), validate(createFamilyMemberSchema), controller.create);
router.get("/", authenticate, authorizeFamilyOrStaff(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(paramsSchema, "params"), validate(listFamilyMembersQuerySchema, "query"), controller.list);
router.get("/:memberId", authenticate, authorizeFamilyOrStaff(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(memberParamsSchema, "params"), controller.get);
router.patch("/:memberId", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(memberParamsSchema, "params"), validate(updateFamilyMemberSchema), controller.update);
router.delete("/:memberId", authenticate, authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.FIELD_RESEARCHER), requireFamilyPasswordChanged, validate(memberParamsSchema, "params"), controller.remove);

export default router;
