import { Router } from "express";
import * as itemController from "./item.controller.js";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { createItemSchema, idParamsSchema, listItemsQuerySchema, updateItemSchema } from "./item.schema.js";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER),
  validate(listItemsQuerySchema, "query"),
  itemController.findAll,
);
router.get(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER),
  validate(idParamsSchema, "params"),
  itemController.findOne,
);
router.post("/", authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER), validate(createItemSchema), itemController.create);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER), validate(idParamsSchema, "params"), validate(updateItemSchema), itemController.update);
router.delete("/:id", authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER), validate(idParamsSchema, "params"), itemController.remove);
router.patch("/:id/restore", authorize(UserRole.ADMIN, UserRole.INVENTORY_MANAGER), validate(idParamsSchema, "params"), itemController.restore);

export default router;