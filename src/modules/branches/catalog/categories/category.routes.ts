import { Router } from "express";
import * as categoryController from "./category.controller.js";
import { authenticate } from "../../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../../generated/prisma/enums.js";
import { createCategorySchema, idParamsSchema, listCategoriesQuerySchema, updateCategorySchema } from "./category.schema.js";

const router = Router();

router.use(authenticate);

router.get("/", validate(listCategoriesQuerySchema, "query"), categoryController.findAll);
router.get("/:id", validate(idParamsSchema, "params"), categoryController.findOne);

// Mutations restricted to Admins/Managers
router.post("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.INVENTORY_MANAGER), validate(createCategorySchema), categoryController.create);
router.get("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.INVENTORY_MANAGER), validate(listCategoriesQuerySchema, "query"), categoryController.findAll);
router.get("/:id", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.INVENTORY_MANAGER), validate(idParamsSchema, "params"), categoryController.findOne);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.INVENTORY_MANAGER), validate(idParamsSchema, "params"), validate(updateCategorySchema), categoryController.update);
router.delete("/:id", authorize(UserRole.ADMIN), validate(idParamsSchema, "params"), categoryController.remove); // Stricter for delete

export default router;