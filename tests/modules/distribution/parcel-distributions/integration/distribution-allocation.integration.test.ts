import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  ProjectParcelStatus,
  ProjectStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestFamily } from "../../../../builders/family.builder.js";
import { createTestInventory, createTestInventoryParcel } from "../../../../builders/inventory.builder.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { createTestProjectParcelAid } from "../../../../builders/project-parcel-aid.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("distribution inventory allocation", () => {
  it("decrements both warehouse and project stock and pauses when no allocated stock remains", async () => {
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const branch = await createTestBranch();
    const inventory = await createTestInventory(branch.id, distributor.id);
    const family = await createTestFamily(distributor.id, branch.id);
    const parcelTemplate = await createTestParcelTemplate(distributor.id);
    const project = await createTestProject(distributor.id);
    const projectParcelAid = await createTestProjectParcelAid({
      projectId: project.id,
      parcelTemplateId: parcelTemplate.id,
      targetQuantity: 2,
      status: ProjectParcelStatus.ACTIVE,
      allocations: [{ inventoryId: inventory.id, availableQuantity: 1 }],
    });
    await createTestInventoryParcel(inventory.id, parcelTemplate.id, 1);

    const response = await request(app)
      .post("/api/distributions/parcels")
      .set("Authorization", `Bearer ${createTestAccessToken({ ...distributor, branchId: branch.id })}`)
      .send({
        projectId: project.id.toString(),
        familyId: family.id.toString(),
        parcelTemplateIds: [parcelTemplate.id.toString()],
      })
      .expect(201);
    const distributorToken = `Bearer ${createTestAccessToken({ ...distributor, branchId: branch.id })}`;

    await request(app)
      .get(`/api/distributions/parcels/${response.body.data.id}`)
      .set("Authorization", distributorToken)
      .expect(200);
    const projectDistributions = await request(app)
      .get(`/api/distributions/parcels/project/${project.id}`)
      .set("Authorization", distributorToken)
      .expect(200);
    expect(projectDistributions.body.data).toHaveLength(1);
    const distributorDistributions = await request(app)
      .get(`/api/distributions/parcels/distributor/${distributor.id}`)
      .set("Authorization", distributorToken)
      .expect(200);
    expect(distributorDistributions.body.data).toHaveLength(1);

    const [stock, allocation, projectParcel, updatedProject] = await Promise.all([
      prisma.inventoryParcel.findUniqueOrThrow({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: inventory.id,
            parcelTemplateId: parcelTemplate.id,
          },
        },
      }),
      prisma.projectParcelAllocation.findUniqueOrThrow({
        where: {
          projectParcelId_inventoryId: {
            projectParcelId: projectParcelAid.id,
            inventoryId: inventory.id,
          },
        },
      }),
      prisma.projectParcelAid.findUniqueOrThrow({
        where: {
          projectId_parcelTemplateId: {
            projectId: project.id,
            parcelTemplateId: parcelTemplate.id,
          },
        },
      }),
      prisma.project.findUniqueOrThrow({ where: { id: project.id } }),
    ]);

    expect(stock.quantity).toBe(0);
    expect(allocation.availableQuantity).toBe(0);
    expect(allocation.beneficiariesCount).toBe(1);
    expect(projectParcel.status).toBe(ProjectParcelStatus.PAUSED);
    expect(updatedProject.status).toBe(ProjectStatus.PAUSED);
    expect(response.body.data.receivedParcels).toHaveLength(1);
    expect(response.body.data.receivedParcels[0]?.projectParcelAllocationId).toBe(allocation.id.toString());
  });
});
