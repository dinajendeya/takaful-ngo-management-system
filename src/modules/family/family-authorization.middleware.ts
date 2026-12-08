import type { RequestHandler } from "express";
import { PrincipalType } from "../../common/types/auth-user.js";
import { AppError } from "../../common/utils/AppError.js";
import { UserRole } from "../../generated/prisma/enums.js";

export const authorizeFamilyOrStaff = (...roles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    const user = req.user;
    if (user?.principalType === PrincipalType.FAMILY) return next();
    if (
      user?.principalType === PrincipalType.USER
      && user.role !== undefined
      && roles.includes(user.role)
    ) {
      return next();
    }
    return next(new AppError("Forbidden", 403));
  };
