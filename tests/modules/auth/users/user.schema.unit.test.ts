import { describe, expect, it } from "vitest";
import { UserRole } from "../../../../src/generated/prisma/enums.js";
import { createUserSchema, updateUserSchema } from "../../../../src/modules/auth/users/user.schema.js";

describe("user update schema", () => {
  it("rejects account-status and permission fields in update payloads", () => {
    expect(updateUserSchema.safeParse({ fullName: "Valid Name", isActive: false }).success).toBe(false);
    expect(updateUserSchema.safeParse({ fullName: "Valid Name", permissions: ["users:write"] }).success).toBe(false);
  });

  it("requires a branch ID for branch-manager creation but keeps it optional for other roles", () => {
    const common = { fullName: "Valid Name", email: "user@example.com" };
    expect(createUserSchema.safeParse({ ...common, role: UserRole.BRANCH_MANAGER }).success).toBe(false);
    expect(createUserSchema.safeParse({
      ...common,
      role: UserRole.BRANCH_MANAGER,
      branchId: "12",
    }).success).toBe(true);
    expect(createUserSchema.safeParse({ ...common, role: UserRole.DISTRIBUTOR }).success).toBe(true);
  });

  it("accepts only positive integer string branch IDs and does not coerce them to bigint", () => {
    const parsed = updateUserSchema.safeParse({ branchId: "12" });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.branchId).toBe("12");
    expect(updateUserSchema.safeParse({ branchId: "not-an-id" }).success).toBe(false);
    expect(updateUserSchema.safeParse({ branchId: 12 }).success).toBe(false);
  });

  it("rejects explicitly removing a branch while assigning the branch-manager role", () => {
    expect(updateUserSchema.safeParse({
      role: UserRole.BRANCH_MANAGER,
      branchId: null,
    }).success).toBe(false);
  });
});
