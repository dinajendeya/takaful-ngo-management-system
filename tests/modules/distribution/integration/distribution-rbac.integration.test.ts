import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { PrincipalType } from "../../../../src/common/types/auth-user.js";
import { signAccessToken } from "../../../../src/common/utils/jwt.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../builders/branch.builder.js";
import { createTestFamily } from "../../../builders/family.builder.js";
import { createTestInventory } from "../../../builders/inventory.builder.js";
import { createTestParcelTemplate } from "../../../builders/parcel.builder.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestProjectParcelAid } from "../../../builders/project-parcel-aid.builder.js";
import { createTestProjectMonetaryAid } from "../../../builders/project-monetary-aid.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

describe("unified distribution route RBAC and filtering", () => {
  it("applies finance scope before the requested type filter", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const inventoryManager = await createTestUser({ role: UserRole.INVENTORY_MANAGER });
    const branch = await createTestBranch();
    const project = await createTestProject(admin.id);
    const family = await createTestFamily(admin.id, branch.id);
    const aid = await createTestProjectMonetaryAid(project.id, null, { currency: "USD" });
    const monetaryDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: admin.id,
        receivedMonetaries: {
          create: { familyId: family.id, projectMonetaryAidId: aid.id },
        },
      },
    });
    const olderAid = await createTestProjectMonetaryAid(project.id, null, { currency: "USD" });
    const cutoff = new Date(Date.now() - 60 * 60 * 1000);
    await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: admin.id,
        distributedAt: new Date(cutoff.getTime() - 24 * 60 * 60 * 1000),
        receivedMonetaries: {
          create: { familyId: family.id, projectMonetaryAidId: olderAid.id },
        },
      },
    });

    const financeResponse = await request(app)
      .get(`/api/distributions?type=MONETARY&startDate=${encodeURIComponent(cutoff.toISOString())}&projectId=${project.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(200);
    expect(financeResponse.body.data.map((item: { id: string }) => item.id))
      .toContain(monetaryDistribution.id.toString());
    expect(financeResponse.body.data).toHaveLength(1);

    const contradictoryFilter = await request(app)
      .get("/api/distributions?type=PARCEL")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(200);
    expect(contradictoryFilter.body.data).toHaveLength(0);

    const inventoryResponse = await request(app)
      .get("/api/distributions?type=MONETARY")
      .set("Authorization", `Bearer ${createTestAccessToken(inventoryManager)}`)
      .expect(200);
    expect(inventoryResponse.body.data).toHaveLength(0);
  });

  it("lets administrators see both distribution types while finance and inventory views stay scoped", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const inventoryManager = await createTestUser({ role: UserRole.INVENTORY_MANAGER });
    const branch = await createTestBranch();
    const project = await createTestProject(admin.id);
    const family = await createTestFamily(admin.id, branch.id);
    const monetaryAid = await createTestProjectMonetaryAid(project.id, null, { currency: "USD" });
    const inventory = await createTestInventory(branch.id, admin.id);
    const parcelTemplate = await createTestParcelTemplate(admin.id);
    const parcelAid = await createTestProjectParcelAid({
      projectId: project.id,
      parcelTemplateId: parcelTemplate.id,
      targetQuantity: 2,
      allocations: [{ inventoryId: inventory.id, availableQuantity: 1 }],
    });
    const monetaryDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: admin.id,
        receivedMonetaries: {
          create: { familyId: family.id, projectMonetaryAidId: monetaryAid.id },
        },
      },
    });
    const parcelDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: admin.id,
        receivedParcels: {
          create: {
            familyId: family.id,
            projectParcelAllocationId: parcelAid.allocations[0]!.id,
          },
        },
      },
    });

    const adminResponse = await request(app)
      .get(`/api/distributions?projectId=${project.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);
    expect(adminResponse.body.data.map((item: { id: string }) => item.id).sort())
      .toEqual([monetaryDistribution.id.toString(), parcelDistribution.id.toString()].sort());

    const financeResponse = await request(app)
      .get(`/api/distributions?projectId=${project.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(200);
    expect(financeResponse.body.data.map((item: { id: string }) => item.id))
      .toEqual([monetaryDistribution.id.toString()]);

    const inventoryResponse = await request(app)
      .get(`/api/distributions?projectId=${project.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(inventoryManager)}`)
      .expect(200);
    expect(inventoryResponse.body.data.map((item: { id: string }) => item.id))
      .toEqual([parcelDistribution.id.toString()]);
  });

  it("keeps project-manager filters within owned projects and forbids out-of-scope detail", async () => {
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
    const otherDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: otherProject.id,
        distributedById: admin.id,
      },
    });

    const ownList = await request(app)
      .get("/api/distributions")
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(200);
    expect(ownList.body.data.map((item: { id: string }) => item.id))
      .toEqual([ownedDistribution.id.toString()]);

    const filteredOtherProject = await request(app)
      .get(`/api/distributions?projectId=${otherProject.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(200);
    expect(filteredOtherProject.body.data).toHaveLength(0);

    await request(app)
      .get(`/api/distributions/${ownedDistribution.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(200);
    await request(app)
      .get(`/api/distributions/${otherDistribution.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(403);
  });

  it("prevents distributor filters and detail requests from escaping the distributor's scope", async () => {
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
    const otherDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: otherDistributor.id,
      },
    });

    const filteredOtherDistributor = await request(app)
      .get(`/api/distributions?distributorId=${otherDistributor.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    expect(filteredOtherDistributor.body.data).toHaveLength(0);

    await request(app)
      .get(`/api/distributions/${ownDistribution.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    await request(app)
      .get(`/api/distributions/${otherDistribution.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(403);
  });

  it("limits family reads and included receipts to the authenticated family", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const family = await createTestFamily(admin.id, branch.id);
    const otherFamily = await createTestFamily(admin.id, branch.id);
    const project = await createTestProject(admin.id);
    const aid = await createTestProjectMonetaryAid(project.id, null, { currency: "USD" });
    const ownDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: admin.id,
        receivedMonetaries: {
          create: { familyId: family.id, projectMonetaryAidId: aid.id },
        },
      },
    });
    const otherDistribution = await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: project.id,
        distributedById: admin.id,
        receivedMonetaries: {
          create: { familyId: otherFamily.id, projectMonetaryAidId: aid.id },
        },
      },
    });
    const familyToken = signAccessToken({
      sub: family.id.toString(),
      principalType: PrincipalType.FAMILY,
    });

    const response = await request(app)
      .get("/api/distributions")
      .set("Authorization", `Bearer ${familyToken}`)
      .expect(200);
    expect(response.body.data.map((item: { id: string }) => item.id))
      .toEqual([ownDistribution.id.toString()]);
    expect(response.body.data[0].receivedMonetaries.map((receipt: { familyId: string }) => receipt.familyId))
      .toEqual([family.id.toString()]);

    const mismatchedFamilyFilter = await request(app)
      .get(`/api/distributions?familyId=${otherFamily.id}`)
      .set("Authorization", `Bearer ${familyToken}`)
      .expect(200);
    expect(mismatchedFamilyFilter.body.data).toHaveLength(0);

    await request(app)
      .get(`/api/distributions/${ownDistribution.id}`)
      .set("Authorization", `Bearer ${familyToken}`)
      .expect(200);
    await request(app)
      .get(`/api/distributions/${otherDistribution.id}`)
      .set("Authorization", `Bearer ${familyToken}`)
      .expect(403);
  });

  it("keeps branch-manager query filters within the manager's branch", async () => {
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
      .get(`/api/distributions?branchId=${otherBranch.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);
    expect(response.body.data).toHaveLength(0);
    const ownBranchResponse = await request(app)
      .get("/api/distributions")
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);
    expect(ownBranchResponse.body.data.map((item: { id: string }) => item.id))
      .toEqual([ownDistribution.id.toString()]);
  });

  it("denies project managers on inventory creation and removes the old untyped POST route", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const project = await createTestProject(admin.id);
    const familyId = "1";
    const token = createTestAccessToken(projectManager);

    await request(app)
      .post("/api/distributions/parcels")
      .set("Authorization", `Bearer ${token}`)
      .send({ projectId: project.id.toString(), familyId, parcelTemplateIds: ["1"] })
      .expect(403);

    await request(app)
      .post("/api/distributions")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({ projectId: project.id.toString(), familyId, parcelTemplateIds: ["1"] })
      .expect(404);
  });
});
