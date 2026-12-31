import { describe, expect, it } from "vitest";
import { PrincipalType, UserRole } from "../../../src/generated/prisma/enums.js";
import type { AuthUser } from "../../../src/common/types/auth-user.js";
import { ensureProjectAccess, projectScope } from "../../../src/common/policies/project.policy.js";

describe("project policy", () => {
  const projectManager: AuthUser = {
    sub: "12",
    principalType: PrincipalType.USER,
    sessionVersion: 0,
    role: UserRole.PROJECT_MANAGER,
  };

  it("returns a manager scope only for project managers", () => {
    expect(projectScope(projectManager)).toBe(12n);
    expect(projectScope({ ...projectManager, role: UserRole.ADMIN })).toBeUndefined();
  });

  it("allows access to assigned projects and rejects unassigned projects", () => {
    expect(() => ensureProjectAccess(projectManager, 12n)).not.toThrow();
    expect(() => ensureProjectAccess(projectManager, 13n)).toThrow("Forbidden");
    expect(() => ensureProjectAccess(projectManager, null)).toThrow("Forbidden");
    expect(() => ensureProjectAccess(projectManager, undefined)).toThrow("Forbidden");
  });
});
