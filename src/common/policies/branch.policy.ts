import type { AuthUser } from "../types/auth-user.js";
import { AppError } from "../utils/AppError.js";
import { parseId } from "../utils/parseId.js";
import { UserRole } from "../../generated/prisma/enums.js";

export const branchScope = (actor: AuthUser): bigint | undefined => {
  if (actor.role !== UserRole.BRANCH_MANAGER) return undefined;
  if (!actor.branchId || !/^[1-9]\d*$/.test(actor.branchId)) {
    throw new AppError("Forbidden", 403);
  }
  return parseId(actor.branchId);
};

export const ensureBranchAccess = (actor: AuthUser, resourceBranchId: bigint) => {
  if (actor.role === UserRole.ADMIN) return;
  if (actor.role !== UserRole.BRANCH_MANAGER) {
    throw new AppError("Forbidden", 403);
  }

  const scopedBranchId = branchScope(actor);
  if (scopedBranchId !== resourceBranchId) {
    throw new AppError("Forbidden", 403);
  }
};
