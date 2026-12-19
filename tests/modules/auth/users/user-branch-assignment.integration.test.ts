import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";
import { createTestBranch } from "../../../builders/branch.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const userPayload = (email: string, role: UserRole, branchId?: string) => ({
  fullName: "Branch Assignment User",
  email,
  role,
  ...(branchId !== undefined && { branchId }),
});

describe("branch manager user branch assignment", () => {
  it("requires a branch on creation and verifies that the branch exists", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const token = `Bearer ${createTestAccessToken(admin)}`;

    await request(app)
      .post("/api/users")
      .set("Authorization", token)
      .send(userPayload("manager-no-branch@example.com", UserRole.BRANCH_MANAGER))
      .expect(400);

    await request(app)
      .post("/api/users")
      .set("Authorization", token)
      .send(userPayload("manager-invalid-branch@example.com", UserRole.BRANCH_MANAGER, "invalid"))
      .expect(400);

    await request(app)
      .post("/api/users")
      .set("Authorization", token)
      .send(userPayload("manager-missing-branch@example.com", UserRole.BRANCH_MANAGER, "999999999"))
      .expect(404);

    const branch = await createTestBranch();
    const created = await request(app)
      .post("/api/users")
      .set("Authorization", token)
      .send(userPayload("manager-valid-branch@example.com", UserRole.BRANCH_MANAGER, branch.id.toString()))
      .expect(201);

    expect(created.body.data).toMatchObject({
      role: UserRole.BRANCH_MANAGER,
      branchId: branch.id.toString(),
    });
  });

  it("requires a valid branch when assigning the branch-manager role or changing its branch", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const employee = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const branch = await createTestBranch();
    const token = `Bearer ${createTestAccessToken(admin)}`;

    await request(app)
      .patch(`/api/users/${employee.id}`)
      .set("Authorization", token)
      .send({ role: UserRole.BRANCH_MANAGER })
      .expect(400);

    await request(app)
      .patch(`/api/users/${employee.id}`)
      .set("Authorization", token)
      .send({ role: UserRole.BRANCH_MANAGER, branchId: "999999999" })
      .expect(404);

    const assigned = await request(app)
      .patch(`/api/users/${employee.id}`)
      .set("Authorization", token)
      .send({ role: UserRole.BRANCH_MANAGER, branchId: branch.id.toString() })
      .expect(200);
    expect(assigned.body.data.branchId).toBe(branch.id.toString());

    const alreadyAssignedEmployee = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      branchId: branch.id,
    });
    const changedRole = await request(app)
      .patch(`/api/users/${alreadyAssignedEmployee.id}`)
      .set("Authorization", token)
      .send({ role: UserRole.BRANCH_MANAGER })
      .expect(200);
    expect(changedRole.body.data.branchId).toBe(branch.id.toString());

    await request(app)
      .patch(`/api/users/${employee.id}`)
      .set("Authorization", token)
      .send({ branchId: null })
      .expect(400);
  });
});
