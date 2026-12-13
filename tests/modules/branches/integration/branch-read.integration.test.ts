import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../builders/branch.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const clearBranchTestData = async () => {
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.user.deleteMany(),
    prisma.branch.deleteMany(),
  ]);
};

const expectApiError = (response: { body: unknown }, message: string) => {
  expect(response.body).toEqual({ success: false, message });
};

beforeAll(async () => {
  await prisma.$connect();
});
beforeEach(clearBranchTestData);
afterAll(clearBranchTestData);

describe("branch read visibility", () => {
  it("returns all branches with full details to admins", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branches = await Promise.all([
      createTestBranch({ name: "Admin Branch A" }),
      createTestBranch({ name: "Admin Branch B" }),
      createTestBranch({ name: "Admin Branch C" }),
    ]);

    const response = await request(app)
      .get("/api/branches")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      meta: { total: 3, page: 1, limit: 20 },
    });
    expect(response.body.data).toHaveLength(3);
    for (const branch of branches) {
      expect(response.body.data).toEqual(expect.arrayContaining([
        expect.objectContaining({
          id: branch.id.toString(),
          name: branch.name,
          governorate: branch.governorate,
        }),
      ]));
    }
  });

  it("returns a manager's own branch in full and other branches as summaries", async () => {
    const [branchA, branchB, branchC] = await Promise.all([
      createTestBranch({ name: "Manager Branch A" }),
      createTestBranch({ name: "Manager Branch B" }),
      createTestBranch({ name: "Manager Branch C" }),
    ]);
    const branchManager = await createTestUser({
      role: UserRole.BRANCH_MANAGER,
      branchId: branchA.id,
    });

    const response = await request(app)
      .get("/api/branches")
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      meta: { total: 3, page: 1, limit: 20 },
    });
    expect(response.body.data).toHaveLength(3);

    const ownBranch = response.body.data.find((branch: { name: string }) =>
      branch.name === branchA.name,
    );
    const otherBranches = response.body.data.filter((branch: { name: string }) =>
      branch.name === branchB.name || branch.name === branchC.name,
    );

    expect(ownBranch).toMatchObject({ id: branchA.id.toString(), name: branchA.name });
    expect(otherBranches).toHaveLength(2);
    for (const branch of otherBranches) {
      expect(branch).not.toHaveProperty("id");
    }
  });

  it("returns full details when a branch manager fetches their own branch", async () => {
    const branch = await createTestBranch({ name: "Own Branch Details" });
    const branchManager = await createTestUser({
      role: UserRole.BRANCH_MANAGER,
      branchId: branch.id,
    });

    const response = await request(app)
      .get(`/api/branches/${branch.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        id: branch.id.toString(),
        name: branch.name,
        governorate: branch.governorate,
        users: expect.arrayContaining([
          expect.objectContaining({ id: branchManager.id.toString() }),
        ]),
      },
    });
  });

  it("strips the id when a branch manager fetches another branch", async () => {
    const [branchA, branchB] = await Promise.all([
      createTestBranch({ name: "Own Branch" }),
      createTestBranch({ name: "Other Branch" }),
    ]);
    const branchManager = await createTestUser({
      role: UserRole.BRANCH_MANAGER,
      branchId: branchA.id,
    });

    const response = await request(app)
      .get(`/api/branches/${branchB.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        name: branchB.name,
        governorate: branchB.governorate,
      },
    });
    expect(response.body.data.id).toBeUndefined();
    expect(response.body.data).not.toHaveProperty("id");
  });

  it("returns not found for a non-existent branch id", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const response = await request(app)
      .get("/api/branches/9223372036854775807")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(404);

    expectApiError(response, "Branch not found");
  });
});
