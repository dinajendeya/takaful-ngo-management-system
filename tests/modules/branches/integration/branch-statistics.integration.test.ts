import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  ProjectMonetaryAidStatus,
  ProjectParcelStatus,
  ProjectStatus,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../builders/branch.builder.js";
import { createTestFamily } from "../../../builders/family.builder.js";
import { createTestInventory } from "../../../builders/inventory.builder.js";
import { createTestParcelTemplate } from "../../../builders/parcel.builder.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestProjectMonetaryAid } from "../../../builders/project-monetary-aid.builder.js";
import { createTestProjectParcelAid } from "../../../builders/project-parcel-aid.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

describe("branch statistics", () => {
  it("counts branch records using list rules and grants access only to admins or the assigned manager", async () => {
    const branch = await createTestBranch();
    const otherBranch = await createTestBranch();
    const admin = await createTestUser({
      role: UserRole.ADMIN,
      branchId: otherBranch.id,
    });
    const manager = await createTestUser({
      role: UserRole.BRANCH_MANAGER,
      branchId: branch.id,
    });
    await createTestUser({
      role: UserRole.DISTRIBUTOR,
      branchId: branch.id,
      isActive: false,
    });

    const family = await createTestFamily(manager.id, branch.id);
    await createTestFamily(manager.id, branch.id, { deletedAt: new Date() });
    const inventory = await createTestInventory(branch.id, manager.id);
    await createTestInventory(branch.id, manager.id, { isActive: false });

    const cancelledProject = await createTestProject(admin.id, { status: ProjectStatus.CANCELLED });
    const cancelledAid = await createTestProjectMonetaryAid(
      cancelledProject.id,
      null,
      { status: ProjectMonetaryAidStatus.CANCELLED },
    );
    const parcelTemplate = await createTestParcelTemplate(admin.id);
    const cancelledParcelAid = await createTestProjectParcelAid({
      projectId: cancelledProject.id,
      parcelTemplateId: parcelTemplate.id,
      targetQuantity: 1,
      status: ProjectParcelStatus.CANCELLED,
      allocations: [{ inventoryId: inventory.id }],
    });

    await prisma.distribution.create({
      data: {
        branchId: branch.id,
        projectId: cancelledProject.id,
        distributedById: manager.id,
        receivedMonetaries: {
          create: { familyId: family.id, projectMonetaryAidId: cancelledAid.id },
        },
        receivedParcels: {
          create: {
            familyId: family.id,
            projectParcelAllocationId: cancelledParcelAid.allocations[0]!.id,
          },
        },
      },
    });

    const managerToken = `Bearer ${createTestAccessToken(manager)}`;
    const managerStats = await request(app)
      .get(`/api/branches/${branch.id}/statistics`)
      .set("Authorization", managerToken)
      .expect(200);
    expect(managerStats.body).toEqual({
      success: true,
      data: {
        totalUsers: 2,
        totalFamilies: 1,
        totalInventories: 1,
        totalMonetaryDistributions: 1,
        totalParcelDistributions: 1,
      },
    });

    await request(app)
      .get(`/api/branches/${otherBranch.id}/statistics`)
      .set("Authorization", managerToken)
      .expect(403);

    const adminToken = `Bearer ${createTestAccessToken(admin)}`;
    const otherBranchStats = await request(app)
      .get(`/api/branches/${otherBranch.id}/statistics`)
      .set("Authorization", adminToken)
      .expect(200);
    expect(otherBranchStats.body.data.totalUsers).toBe(1);

    await request(app)
      .get("/api/branches/not-an-id/statistics")
      .set("Authorization", adminToken)
      .expect(400);
    await request(app)
      .get("/api/branches/9223372036854775807/statistics")
      .set("Authorization", adminToken)
      .expect(404);
  });
});
