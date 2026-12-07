import { Router } from "express";
import * as templateController from "./parcel.controller.js";
import { authorize } from "../../common/middlewares/authorize.middleware.js"; 
import { authenticate } from "../../common/middlewares/authenticate.middleware.js";
import { validate } from "../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../generated/prisma/enums.js";
import { createTemplateSchema, listParcelTemplatesQuerySchema, updateTemplateSchema } from "./parcel.schema.js";
import { idParamsSchema } from "../../common/schemas/common.schema.js";

const router = Router();

router.use(authenticate);

router.get("/", validate(listParcelTemplatesQuerySchema, "query"), templateController.findAll);
router.get("/:id", validate(idParamsSchema, "params"), templateController.findOne);
router.post("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.INVENTORY_MANAGER), validate(createTemplateSchema), templateController.create);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.INVENTORY_MANAGER), validate(idParamsSchema, "params"), validate(updateTemplateSchema), templateController.update);
router.delete("/:id", authorize(UserRole.ADMIN), validate(idParamsSchema, "params"), templateController.archive);

export default router;