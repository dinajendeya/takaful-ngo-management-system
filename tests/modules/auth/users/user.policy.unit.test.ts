import { describe, expect, it } from "vitest";
import { PrincipalType, UserRole } from "../../../../src/generated/prisma/enums.js";
import type { AuthUser } from "../../../../src/common/types/auth-user.js";
import {
  assertCanChangeUserStatus,
  assertCanCreateUser,
  assertCanUpdateUser,
  assertCanViewUser,
  getVisibleUserRoles,
} from "../../../../src/modules/auth/users/user.policy.js";

describe("user management policy", () => {
  const admin: AuthUser = {
    sub: "1",
    principalType: PrincipalType.USER,
    sessionVersion: 0,
    role: UserRole.ADMIN,
  };
  const hr: AuthUser = {
    sub: "2",
    principalType: PrincipalType.USER,
    sessionVersion: 0,
    role: UserRole.HR,
  };
  const employeeRoles = [
    UserRole.BRANCH_MANAGER,
    UserRole.FIELD_RESEARCHER,
    UserRole.INVENTORY_MANAGER,
    UserRole.FINANCE_MANAGER,
    UserRole.PROJECT_MANAGER,
    UserRole.DISTRIBUTOR,
  ];

  it("limits HR visibility to HR and regular employee roles", () => {
    expect(getVisibleUserRoles(admin)).toBeUndefined();
    expect(getVisibleUserRoles(hr)).toEqual([UserRole.HR, ...employeeRoles]);
    expect(() => getVisibleUserRoles({ ...hr, role: UserRole.DISTRIBUTOR })).toThrow("Forbidden");
    expect(() => assertCanViewUser(hr, UserRole.ADMIN)).toThrow("Forbidden");
    expect(() => assertCanViewUser(hr, UserRole.HR)).not.toThrow();
    expect(() => assertCanViewUser(hr, UserRole.DISTRIBUTOR)).not.toThrow();
    expect(() => assertCanViewUser(admin, UserRole.ADMIN)).not.toThrow();
  });

  it("allows HR to create only regular employee roles", () => {
    for (const role of employeeRoles) {
      expect(() => assertCanCreateUser(hr, role)).not.toThrow();
    }
    expect(() => assertCanCreateUser(hr, UserRole.ADMIN)).toThrow("Forbidden");
    expect(() => assertCanCreateUser(hr, UserRole.HR)).toThrow("Forbidden");
    expect(() => assertCanCreateUser(admin, UserRole.ADMIN)).not.toThrow();
  });

  it("limits HR profile updates by the target's current role and rejects role changes", () => {
    expect(() => assertCanUpdateUser(hr, UserRole.DISTRIBUTOR, { fullName: "Name" })).not.toThrow();
    expect(() => assertCanUpdateUser(hr, UserRole.DISTRIBUTOR, { email: "user@example.com" })).not.toThrow();
    expect(() => assertCanUpdateUser(hr, UserRole.DISTRIBUTOR, { phone: "0501234567" })).not.toThrow();
    expect(() => assertCanUpdateUser(hr, UserRole.DISTRIBUTOR, { branchId: "3" })).not.toThrow();
    expect(() => assertCanUpdateUser(hr, UserRole.DISTRIBUTOR, { role: UserRole.ADMIN })).toThrow("Forbidden");

    expect(() => assertCanUpdateUser(hr, UserRole.HR, { fullName: "Name" })).not.toThrow();
    expect(() => assertCanUpdateUser(hr, UserRole.HR, { phone: "0501234567" })).not.toThrow();
    expect(() => assertCanUpdateUser(hr, UserRole.HR, { email: "hr@example.com" })).toThrow("Forbidden");
    expect(() => assertCanUpdateUser(hr, UserRole.HR, { branchId: null })).toThrow("Forbidden");
    expect(() => assertCanUpdateUser(hr, UserRole.HR, { role: UserRole.DISTRIBUTOR })).toThrow("Forbidden");
    expect(() => assertCanUpdateUser(hr, UserRole.ADMIN, { fullName: "Name" })).toThrow("Forbidden");

    expect(() => assertCanUpdateUser(admin, UserRole.ADMIN, { role: UserRole.HR })).not.toThrow();
  });

  it("allows HR to change status only for regular employees", () => {
    for (const role of employeeRoles) {
      expect(() => assertCanChangeUserStatus(hr, role)).not.toThrow();
    }
    expect(() => assertCanChangeUserStatus(hr, UserRole.HR)).toThrow("Forbidden");
    expect(() => assertCanChangeUserStatus(hr, UserRole.ADMIN)).toThrow("Forbidden");
    expect(() => assertCanChangeUserStatus(admin, UserRole.ADMIN)).not.toThrow();
  });
});
