import { PrincipalType, UserRole } from "../../generated/prisma/enums.js";

export { PrincipalType };

export interface AuthUser {
  sub: string;
  principalType: PrincipalType;
  role?: UserRole;
  branchId?: string | null;
  mustChangePassword?: boolean;
  sessionVersion?: string;
}