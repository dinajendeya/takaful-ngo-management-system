import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as userController from "./user.controller.js";
import { createUserSchema, updateUserSchema, userIdParamsSchema, listUsersQuerySchema } from "./user.schema.js";
import { upload } from "../../../common/middlewares/upload.middleware.js";


const router = Router();
router.use(authenticate);

router.get("/", authorize(UserRole.ADMIN), validate(listUsersQuerySchema), userController.list);
router.get("/:id", authorize(UserRole.ADMIN), validate(userIdParamsSchema, "params"), userController.get);
router.post("/", authorize(UserRole.ADMIN), validate(createUserSchema), userController.create);
router.patch("/:id", authorize(UserRole.ADMIN), validate(userIdParamsSchema, "params"), validate(updateUserSchema), userController.update);
router.patch("/:id/activate", authorize(UserRole.ADMIN), validate(userIdParamsSchema, "params"), userController.activate);
router.patch("/:id/deactivate", authorize(UserRole.ADMIN), validate(userIdParamsSchema, "params"), userController.deactivate);
router.patch("/me/avater", upload.single("avatar"), userController.updateAvatar);

export default router;
