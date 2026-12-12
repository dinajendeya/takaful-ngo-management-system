import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  PrincipalType,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../builders/branch.builder.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const createScenario = async () => {
  const [branchA, branchB] = await Promise.all([
    createTestBranch({ name: "Audit Branch A" }),
    createTestBranch({ name: "Audit Branch B" }),
  ]);
  const [admin, financeManager, inventoryManager, branchManager, projectManager] =
    await Promise.all([
      createTestUser({ role: UserRole.ADMIN }),
      createTestUser({ role: UserRole.FINANCE_MANAGER }),
      createTestUser({ role: UserRole.INVENTORY_MANAGER }),
      createTestUser({ role: UserRole.BRANCH_MANAGER, branchId: branchA.id }),
      createTestUser({ role: UserRole.PROJECT_MANAGER }),
    ]);
  const [projectA, projectB] = await Promise.all([
    createTestProject(admin.id, { projectManagerId: projectManager.id }),
    createTestProject(admin.id),
  ]);

  const records = await Promise.all([
    prisma.auditLog.create({
      data: {
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.MONETARY_DONATION,
        entityId: BigInt(1),
        branchId: branchA.id,
        projectId: projectA.id,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    }),
    prisma.auditLog.create({
      data: {
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.PARCEL_DONATION,
        entityId: BigInt(2),
        branchId: branchA.id,
        createdAt: new Date("2026-01-02T00:00:00.000Z"),
      },
    }),
    prisma.auditLog.create({
      data: {
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: AuditAction.DISTRIBUTE,
        entityType: AuditEntityType.MONETARY_DISTRIBUTION,
        entityId: BigInt(3),
        branchId: branchA.id,
        projectId: projectA.id,
        createdAt: new Date("2026-01-03T00:00:00.000Z"),
      },
    }),
    prisma.auditLog.create({
      data: {
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: AuditAction.DISTRIBUTE,
        entityType: AuditEntityType.PARCEL_DISTRIBUTION,
        entityId: BigInt(4),
        branchId: branchA.id,
        projectId: projectA.id,
        createdAt: new Date("2026-01-04T00:00:00.000Z"),
      },
    }),
    prisma.auditLog.create({
      data: {
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.USER,
        entityId: admin.id,
        createdAt: new Date("2026-01-05T00:00:00.000Z"),
      },
    }),
    prisma.auditLog.create({
      data: {
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: AuditAction.DISTRIBUTE,
        entityType: AuditEntityType.MONETARY_DISTRIBUTION,
        entityId: BigInt(6),
        branchId: branchB.id,
        projectId: projectB.id,
        createdAt: new Date("2026-01-06T00:00:00.000Z"),
      },
    }),
  ]);

  return {
    branchA,
    branchB,
    admin,
    financeManager,
    inventoryManager,
    branchManager,
    projectManager,
    projectB,
    records,
  };
};

const getAudits = (
  user: Awaited<ReturnType<typeof createTestUser>>,
  query: Record<string, string> = {},
) =>
  request(app)
    .get("/api/audits")
    .set("Authorization", `Bearer ${createTestAccessToken(user)}`)
    .query(query);

const expectEntityTypes = (
  data: Array<{ entityType: AuditEntityType }>,
  expected: AuditEntityType[],
) => {
  expect(data).toHaveLength(expected.length);
  expect(data.map((audit) => audit.entityType).sort()).toEqual([...expected].sort());
};

describe("audit listing and role scoping", () => {
  it("returns all six audit records to admins, including the user who acted", async () => {
    const scenario = await createScenario();
    const response = await getAudits(scenario.admin).expect(200);

    expect(response.body).toMatchObject({
      success: true,
      meta: { page: 1, limit: 20, total: 6, totalPages: 1 },
    });
    expectEntityTypes(response.body.data, [
      AuditEntityType.MONETARY_DONATION,
      AuditEntityType.PARCEL_DONATION,
      AuditEntityType.MONETARY_DISTRIBUTION,
      AuditEntityType.PARCEL_DISTRIBUTION,
      AuditEntityType.USER,
      AuditEntityType.MONETARY_DISTRIBUTION,
    ]);
    expect(response.body.data[0].user).toMatchObject({
      id: scenario.admin.id.toString(),
      fullName: scenario.admin.fullName,
      email: scenario.admin.email,
      role: UserRole.ADMIN,
    });
  });

  it("limits finance managers by entity type, including cross-branch monetary records", async () => {
    const scenario = await createScenario();
    const response = await getAudits(scenario.financeManager).expect(200);

    expectEntityTypes(response.body.data, [
      AuditEntityType.MONETARY_DONATION,
      AuditEntityType.MONETARY_DISTRIBUTION,
      AuditEntityType.MONETARY_DISTRIBUTION,
    ]);
    expect(response.body.data.map((audit: { id: string }) => audit.id))
      .toContain(scenario.records[5].id.toString());
  });

  it("limits inventory managers to inventory-related entity types", async () => {
    const scenario = await createScenario();
    const response = await getAudits(scenario.inventoryManager).expect(200);

    expectEntityTypes(response.body.data, [
      AuditEntityType.PARCEL_DONATION,
      AuditEntityType.PARCEL_DISTRIBUTION,
    ]);
  });

  it("limits branch managers to audits in their assigned branch", async () => {
    const scenario = await createScenario();
    const response = await getAudits(scenario.branchManager).expect(200);

    expectEntityTypes(response.body.data, [
      AuditEntityType.MONETARY_DONATION,
      AuditEntityType.PARCEL_DONATION,
      AuditEntityType.MONETARY_DISTRIBUTION,
      AuditEntityType.PARCEL_DISTRIBUTION,
    ]);
    expect(response.body.data.map((audit: { id: string }) => audit.id))
      .not.toContain(scenario.records[4].id.toString());
  });

  it("limits project managers to audits for their managed projects", async () => {
    const scenario = await createScenario();
    const response = await getAudits(scenario.projectManager).expect(200);

    expectEntityTypes(response.body.data, [
      AuditEntityType.MONETARY_DONATION,
      AuditEntityType.MONETARY_DISTRIBUTION,
      AuditEntityType.PARCEL_DISTRIBUTION,
    ]);
    expect(response.body.data.map((audit: { id: string }) => audit.id))
      .not.toContain(scenario.records[1].id.toString());
  });

  it("rejects roles not authorized to view audits", async () => {
    await createScenario();
    const hr = await createTestUser({ role: UserRole.HR });
    const response = await getAudits(hr).expect(403);

    expect(response.body).toEqual({ success: false, message: "Forbidden" });
  });

  it("applies an entity type filter for admins", async () => {
    const scenario = await createScenario();
    const response = await getAudits(scenario.admin, {
      entityType: AuditEntityType.MONETARY_DONATION,
    }).expect(200);

    expectEntityTypes(response.body.data, [AuditEntityType.MONETARY_DONATION]);
  });

  it("applies a branch filter for admins", async () => {
    const scenario = await createScenario();
    const response = await getAudits(scenario.admin, {
      branchId: scenario.branchA.id.toString(),
    }).expect(200);

    expectEntityTypes(response.body.data, [
      AuditEntityType.MONETARY_DONATION,
      AuditEntityType.PARCEL_DONATION,
      AuditEntityType.MONETARY_DISTRIBUTION,
      AuditEntityType.PARCEL_DISTRIBUTION,
    ]);
  });

  it("does not allow a branch filter to expand a branch manager's scope", async () => {
    const scenario = await createScenario();
    const response = await getAudits(scenario.branchManager, {
      branchId: scenario.branchB.id.toString(),
    }).expect(200);

    expectEntityTypes(response.body.data, []);
  });

  it("does not allow a project filter to expand a project manager's scope", async () => {
    const scenario = await createScenario();
    const response = await getAudits(scenario.projectManager, {
      projectId: scenario.projectB.id.toString(),
    }).expect(200);

    expectEntityTypes(response.body.data, []);
  });
});
