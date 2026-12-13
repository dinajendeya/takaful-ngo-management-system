import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  GazaGovernorate,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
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

const getBranchAudit = (entityId: bigint, action: AuditAction) =>
  prisma.auditLog.findFirst({
    where: {
      entityType: AuditEntityType.BRANCH,
      entityId,
      action,
    },
    orderBy: { createdAt: "desc" },
  });

beforeAll(async () => {
  await prisma.$connect();
});
beforeEach(clearBranchTestData);
afterAll(clearBranchTestData);

describe("branch creation", () => {
  it("allows admins to create branches and records a CREATE audit", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const response = await request(app)
      .post("/api/branches")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        name: "New Test Branch",
        governorate: GazaGovernorate.GAZA,
        address: "Main Street",
        phone: "+970599123456",
      })
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        name: "New Test Branch",
        governorate: GazaGovernorate.GAZA,
        address: "Main Street",
        phone: "+970599123456",
      },
    });
    expect(response.body.data.id).toEqual(expect.any(String));

    const audit = await getBranchAudit(BigInt(response.body.data.id), AuditAction.CREATE);
    expect(audit).not.toBeNull();
    expect(audit?.newValues).toMatchObject({ name: "New Test Branch" });
    expect(audit?.oldValues).toBeNull();
  });

  it("rejects duplicate branch names with a conflict response", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    await createTestBranch({ name: "Existing Branch" });

    const response = await request(app)
      .post("/api/branches")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        name: "Existing Branch",
        governorate: GazaGovernorate.GAZA,
      })
      .expect(409);

    expectApiError(response, "Branch with this name already exists");
  });

  it("denies branch managers and regular users from creating branches", async () => {
    const branch = await createTestBranch({ name: "Manager Branch" });
    const branchManager = await createTestUser({
      role: UserRole.BRANCH_MANAGER,
      branchId: branch.id,
    });
    const regularUser = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const payload = {
      name: "Unauthorized Branch",
      governorate: GazaGovernorate.GAZA,
    };

    for (const user of [branchManager, regularUser]) {
      const response = await request(app)
        .post("/api/branches")
        .set("Authorization", `Bearer ${createTestAccessToken(user)}`)
        .send(payload)
        .expect(403);

      expectApiError(response, "Forbidden");
    }

    expect(await prisma.branch.findUnique({ where: { name: payload.name } })).toBeNull();
  });
});
