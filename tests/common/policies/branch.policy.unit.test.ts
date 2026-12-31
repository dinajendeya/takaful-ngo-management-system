import { describe, expect, it } from "vitest";
import { PrincipalType, UserRole } from "../../../src/generated/prisma/enums.js";
import type { AuthUser } from "../../../src/common/types/auth-user.js";
import { branchScope, ensureBranchAccess } from "../../../src/common/policies/branch.policy.js";

describe("branch policy", () => {
  const branchManager: AuthUser = {
    sub: "12",
    principalType: PrincipalType.USER,
    sessionVersion: 0,
    role: UserRole.BRANCH_MANAGER,
    branchId: "34",
  };

  it("returns a branch scope only for branch managers", () => {
    expect(branchScope(branchManager)).toBe(34n);
    expect(branchScope({ ...branchManager, role: UserRole.ADMIN })).toBeUndefined();
  });

  it("rejects branch managers without an assigned branch", () => {
    expect(() => branchScope({ ...branchManager, branchId: null })).toThrow("Forbidden");
    expect(() => branchScope({ ...branchManager, branchId: "" })).toThrow("Forbidden");
    expect(() => branchScope({ ...branchManager, branchId: "invalid" })).toThrow("Forbidden");
  });

  it("allows access to the assigned branch and rejects other branches", () => {
    expect(() => ensureBranchAccess(branchManager, 34n)).not.toThrow();
    expect(() => ensureBranchAccess(branchManager, 35n)).toThrow("Forbidden");
    expect(() => ensureBranchAccess({ ...branchManager, role: UserRole.ADMIN }, 35n)).not.toThrow();
    expect(() => ensureBranchAccess({ ...branchManager, role: UserRole.HR }, 34n)).toThrow("Forbidden");
  });
});
