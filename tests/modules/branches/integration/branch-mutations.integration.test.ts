import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { AuditAction, AuditEntityType, UserRole } from "../../../../src/generated/prisma/enums.js";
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

describe("branch updates and status changes", () => {
  it("updates a branch and records old and new values in the audit log", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch({ name: "Branch Before Update" });

    const response = await request(app)
      .patch(`/api/branches/${branch.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({ name: "Branch After Update" })
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        id: branch.id.toString(),
        name: "Branch After Update",
      },
    });

    const audit = await getBranchAudit(branch.id, AuditAction.UPDATE);
    expect(audit).not.toBeNull();
    expect(audit?.oldValues).toMatchObject({ name: "Branch Before Update" });
    expect(audit?.newValues).toMatchObject({ name: "Branch After Update" });
  });

  it("records old and new isActive values for deactivate and activate", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch({ name: "Branch Status Changes", isActive: true });
    const token = `Bearer ${createTestAccessToken(admin)}`;

    const deactivated = await request(app)
      .patch(`/api/branches/${branch.id}/deactivate`)
      .set("Authorization", token)
      .expect(200);
    expect(deactivated.body).toMatchObject({
      success: true,
      data: { id: branch.id.toString(), isActive: false },
    });

    const deactivationAudit = await getBranchAudit(branch.id, AuditAction.DEACTIVATE);
    expect(deactivationAudit).not.toBeNull();
    expect(deactivationAudit?.oldValues).toMatchObject({ isActive: true });
    expect(deactivationAudit?.newValues).toMatchObject({ isActive: false });

    const activated = await request(app)
      .patch(`/api/branches/${branch.id}/activate`)
      .set("Authorization", token)
      .expect(200);
    expect(activated.body).toMatchObject({
      success: true,
      data: { id: branch.id.toString(), isActive: true },
    });

    const activationAudit = await getBranchAudit(branch.id, AuditAction.ACTIVATE);
    expect(activationAudit).not.toBeNull();
    expect(activationAudit?.oldValues).toMatchObject({ isActive: false });
    expect(activationAudit?.newValues).toMatchObject({ isActive: true });
  });
});
