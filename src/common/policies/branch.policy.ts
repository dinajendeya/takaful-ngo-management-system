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
  const scopedBranchId = branchScope(actor);
  if (scopedBranchId !== undefined && scopedBranchId !== resourceBranchId) {
    throw new AppError("Forbidden", 403);
  }
};
