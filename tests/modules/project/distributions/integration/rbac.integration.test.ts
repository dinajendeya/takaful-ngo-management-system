import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("distribution route RBAC and scoping", () => {
  it("denies finance managers inventory lists and inventory managers monetary lists", async () => {
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const inventoryManager = await createTestUser({ role: UserRole.INVENTORY_MANAGER });

    await request(app)
      .get("/api/distributions/inventory")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(403);
    await request(app)
      .get("/api/distributions/monetary")
      .set("Authorization", `Bearer ${createTestAccessToken(inventoryManager)}`)
      .expect(403);
  });

  it("allows finance managers and inventory managers to view only their distribution type", async () => {
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const inventoryManager = await createTestUser({ role: UserRole.INVENTORY_MANAGER });

    await request(app)
      .get("/api/distributions/monetary")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(200);
    await request(app)
      .get("/api/distributions/inventory")
      .set("Authorization", `Bearer ${createTestAccessToken(inventoryManager)}`)
      .expect(200);
  });

  it("limits project-manager global and project-specific lists to owned projects", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const otherManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const branch = await createTestBranch();
    const ownedProject = await createTestProject(admin.id, { projectManagerId: projectManager.id });
    const otherProject = await createTestProject(admin.id, { projectManagerId: otherManager.id });

    const ownedDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: ownedProject.id,
        distributedById: admin.id,
      },
    });
    await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: otherProject.id,
        distributedById: admin.id,
      },
    });

    const globalResponse = await request(app)
      .get("/api/distributions")
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(200);
    expect(globalResponse.body.data.map((distribution: { id: string }) => distribution.id))
      .toEqual([ownedDistribution.id.toString()]);

    const projectResponse = await request(app)
      .get(`/api/distributions/project/${ownedProject.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(200);
    expect(projectResponse.body.data).toHaveLength(1);

    await request(app)
      .get(`/api/distributions/project/${otherProject.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(403);
  });

  it("denies project managers on inventory creation and removes the old untyped POST route", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const project = await createTestProject(admin.id);
    const familyId = "1";
    const token = createTestAccessToken(projectManager);

    await request(app)
      .post("/api/distributions/inventory")
      .set("Authorization", `Bearer ${token}`)
      .send({ projectId: project.id.toString(), familyId, parcelTemplateIds: ["1"] })
      .expect(403);

    await request(app)
      .post("/api/distributions")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({ projectId: project.id.toString(), familyId, parcelTemplateIds: ["1"] })
      .expect(404);
  });

  it("limits distributor lists to distributions they created", async () => {
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const otherDistributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const project = await createTestProject(admin.id);
    const ownDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: distributor.id,
      },
    });
    await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: otherDistributor.id,
      },
    });
    const branchScopedDistributor = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      branchId: branch.id,
    });
    const ownBranchDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: branchScopedDistributor.id,
      },
    });

    const response = await request(app)
      .get("/api/distributions")
      .set("Authorization", `Bearer ${createTestAccessToken({
        ...branchScopedDistributor,
        branchId: branch.id,
      })}`)
      .expect(200);

    expect(response.body.data.map((distribution: { id: string }) => distribution.id))
      .toEqual([ownBranchDistribution.id.toString()]);
    expect(ownDistribution.id).not.toBe(ownBranchDistribution.id);
  });

  it("limits branch managers to distributions from their own branch", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const otherBranch = await createTestBranch();
    const branchManager = await createTestUser({
      role: UserRole.BRANCH_MANAGER,
      branchId: branch.id,
    });
    const project = await createTestProject(admin.id);
    const ownDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: admin.id,
      },
    });
    await prisma.distribution.create({
      data: {
        branchId: otherBranch.id,
        projectId: project.id,
        distributedById: admin.id,
      },
    });

    const response = await request(app)
      .get("/api/distributions")
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);
    expect(response.body.data.map((distribution: { id: string }) => distribution.id))
      .toEqual([ownDistribution.id.toString()]);
  });
});
