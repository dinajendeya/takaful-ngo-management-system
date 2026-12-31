import { PrincipalType, UserRole } from "../../generated/prisma/enums.js";

export { PrincipalType };

interface AuthUserClaims {
  sub: string;
  role?: UserRole;
  branchId?: string | null;
  mustChangePassword?: boolean;
}

export type AuthUser =
  | (AuthUserClaims & {
      principalType: typeof PrincipalType.USER;
      sessionVersion: number;
    })
  | (AuthUserClaims & {
      principalType: typeof PrincipalType.DONOR;
      sessionVersion: number;
    })
  | (AuthUserClaims & {
      principalType: typeof PrincipalType.FAMILY;
      sessionVersion?: never;
    })
  | (AuthUserClaims & {
      principalType: typeof PrincipalType.VOLUNTEER;
      sessionVersion?: never;
    });