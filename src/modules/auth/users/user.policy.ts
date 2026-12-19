import type { AuthUser } from "../../../common/types/auth-user.js";
import { AppError } from "../../../common/utils/AppError.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import type { UpdateUserDto } from "./user.types.js";

const employeeRoles: UserRole[] = [
  UserRole.BRANCH_MANAGER,
  UserRole.FIELD_RESEARCHER,
  UserRole.INVENTORY_MANAGER,
  UserRole.FINANCE_MANAGER,
  UserRole.PROJECT_MANAGER,
  UserRole.DISTRIBUTOR,
];

const hrVisibleRoles = [UserRole.HR, ...employeeRoles];
const profileFields = ["fullName", "email", "role", "branchId", "phone"];
const forbidden = () => {
  throw new AppError("Forbidden", 403);
};

export const getVisibleUserRoles = (actor: AuthUser): UserRole[] | undefined => {
  if (actor.role === UserRole.ADMIN) return undefined;
  if (actor.role === UserRole.HR) return [...hrVisibleRoles];
  return forbidden();
};

export const assertCanViewUser = (actor: AuthUser, targetRole: UserRole) => {
  if (actor.role === UserRole.ADMIN) return;
  if (actor.role === UserRole.HR && targetRole !== UserRole.ADMIN) return;
  forbidden();
};

export const assertCanCreateUser = (actor: AuthUser, role: UserRole) => {
  if (actor.role === UserRole.ADMIN) return;
  if (actor.role === UserRole.HR && employeeRoles.includes(role)) return;
  forbidden();
};

export const assertCanUpdateUser = (
  actor: AuthUser,
  targetRole: UserRole,
  data: UpdateUserDto,
) => {
  const fields = Object.keys(data);
  if (fields.some((field) => !profileFields.includes(field))) forbidden();
  if (actor.role === UserRole.ADMIN) return;
  if (actor.role !== UserRole.HR || targetRole === UserRole.ADMIN) forbidden();

  const allowedFields = targetRole === UserRole.HR
    ? ["fullName", "phone"]
    : ["fullName", "email", "phone", "branchId"];
  if (fields.some((field) => !allowedFields.includes(field))) forbidden();
};

export const assertCanChangeUserStatus = (actor: AuthUser, targetRole: UserRole) => {
  if (actor.role === UserRole.ADMIN) return;
  if (actor.role === UserRole.HR && employeeRoles.includes(targetRole)) return;
  forbidden();
};
