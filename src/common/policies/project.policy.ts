import type { AuthUser } from "../types/auth-user.js";
import { AppError } from "../utils/AppError.js";
import { parseId } from "../utils/parseId.js";
import { UserRole } from "../../generated/prisma/enums.js";

export const projectScope = (actor: AuthUser): bigint | undefined =>
  actor.role === UserRole.PROJECT_MANAGER ? parseId(actor.sub) : undefined;

export const ensureProjectAccess = (
  actor: AuthUser,
  projectManagerId: bigint | null | undefined,
) => {
  const scopedManagerId = projectScope(actor);
  if (scopedManagerId !== undefined && projectManagerId !== scopedManagerId) {
    throw new AppError("Forbidden", 403);
  }
};
