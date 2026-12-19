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
  it("returns lightweight branch summaries to admins", async () => {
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
    for (const branch of response.body.data) {
      expect(branch).not.toHaveProperty("users");
      expect(branch).not.toHaveProperty("families");
      expect(branch).not.toHaveProperty("inventories");
    }
  });

  it("returns lightweight summaries with IDs for branch managers", async () => {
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

    expect(response.body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: branchA.id.toString(), name: branchA.name }),
      expect.objectContaining({ id: branchB.id.toString(), name: branchB.name }),
      expect.objectContaining({ id: branchC.id.toString(), name: branchC.name }),
    ]));
    for (const branch of response.body.data) {
      expect(branch).not.toHaveProperty("users");
      expect(branch).not.toHaveProperty("families");
      expect(branch).not.toHaveProperty("inventories");
    }
  });

  it("returns lightweight branch information when a manager fetches a branch", async () => {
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
      },
    });
    expect(response.body.data).not.toHaveProperty("users");
    expect(response.body.data).not.toHaveProperty("families");
    expect(response.body.data).not.toHaveProperty("inventories");
  });

  it("returns the branch ID when a manager fetches another branch", async () => {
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
        id: branchB.id.toString(),
        name: branchB.name,
        governorate: branchB.governorate,
      },
    });
    expect(response.body.data).not.toHaveProperty("users");
    expect(response.body.data).not.toHaveProperty("families");
    expect(response.body.data).not.toHaveProperty("inventories");
  });

  it("denies branch requests when a branch manager has no assigned branch", async () => {
    const branch = await createTestBranch();
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER });
    const token = `Bearer ${createTestAccessToken(branchManager)}`;

    const listResponse = await request(app)
      .get("/api/branches")
      .set("Authorization", token)
      .expect(403);
    expectApiError(listResponse, "Forbidden");

    const branchResponse = await request(app)
      .get(`/api/branches/${branch.id}`)
      .set("Authorization", token)
      .expect(403);
    expectApiError(branchResponse, "Forbidden");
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
