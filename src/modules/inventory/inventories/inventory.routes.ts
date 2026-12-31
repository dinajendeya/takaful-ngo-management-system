import { Router } from "express";
import * as inventoryController from "./inventory.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { createInventorySchema, listInventoriesQuerySchema, updateInventorySchema } from "./inventory.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

const router = Router();

router.use(authenticate);

// The Service layer will enforce that Managers only see their own branch.
router.get("/", authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER, UserRole.BRANCH_MANAGER), validate(listInventoriesQuerySchema, "query"), inventoryController.findAll);
router.get("/:id", authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER, UserRole.BRANCH_MANAGER), validate(idParamsSchema, "params"), inventoryController.findOne);
router.get("/:id/stock", authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER, UserRole.BRANCH_MANAGER), validate(idParamsSchema, "params"), inventoryController.findStock);

// deactivating restricted to Admin and Managers
router.post("/", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.INVENTORY_MANAGER), validate(createInventorySchema), inventoryController.create);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.INVENTORY_MANAGER), validate(idParamsSchema, "params"), validate(updateInventorySchema), inventoryController.update);
router.delete("/:id", authorize(UserRole.ADMIN, UserRole.BRANCH_MANAGER), validate(idParamsSchema, "params"), inventoryController.deactivate);

export default router;