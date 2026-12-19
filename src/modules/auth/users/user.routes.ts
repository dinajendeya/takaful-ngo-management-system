import { Router } from "express";
import { authenticate } from "../../../common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../common/middlewares/authorize.middleware.js";
import { validate } from "../../../common/middlewares/validate.middleware.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as userController from "./user.controller.js";
import { createUserSchema, updateUserSchema, listUsersQuerySchema } from "./user.schema.js";
import { upload } from "../../../common/middlewares/upload.middleware.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";
import authRoutes from "../user-auth/auth.routes.js";


const router = Router();

router.use("/", authRoutes);

router.use(authenticate);

router.get("/", authorize(UserRole.ADMIN, UserRole.HR), validate(listUsersQuerySchema, "query"), userController.list);
router.get("/:id", authorize(UserRole.ADMIN, UserRole.HR), validate(idParamsSchema, "params"), userController.get);
router.post("/", authorize(UserRole.ADMIN, UserRole.HR), validate(createUserSchema), userController.create);
router.patch("/:id", authorize(UserRole.ADMIN, UserRole.HR), validate(idParamsSchema, "params"), validate(updateUserSchema), userController.update);
router.patch("/:id/activate", authorize(UserRole.ADMIN, UserRole.HR), validate(idParamsSchema, "params"), userController.activate);
router.patch("/:id/deactivate", authorize(UserRole.ADMIN, UserRole.HR), validate(idParamsSchema, "params"), userController.deactivate);
router.patch("/me/avater", upload.single("avatar"), userController.updateAvatar);

export default router;
