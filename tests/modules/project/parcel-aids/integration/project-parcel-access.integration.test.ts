import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestInventory, createTestInventoryParcel } from "../../../../builders/inventory.builder.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { createTestProjectParcelAid } from "../../../../builders/project-parcel-aid.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

const createProjectParcel = async (projectManagerId?: bigint) => {
  const admin = await createTestUser({ role: UserRole.ADMIN });
  const template = await createTestParcelTemplate(admin.id);
  const project = await createTestProject(admin.id, {
    ...(projectManagerId !== undefined && { projectManagerId }),
  });
  const aid = await createTestProjectParcelAid({
    projectId: project.id,
    parcelTemplateId: template.id,
    targetQuantity: 5,
  });
  return { admin, project, template, aid };
};

const getProjectParcel = (projectId: bigint, aidId: bigint, user: Parameters<typeof createTestAccessToken>[0]) =>
  request(app)
    .get(`/api/projects/${projectId}/parcel-aids/${aidId}`)
    .set("Authorization", `Bearer ${createTestAccessToken(user)}`);

const getProjectParcels = (projectId: bigint, user: Parameters<typeof createTestAccessToken>[0]) =>
  request(app)
    .get(`/api/projects/${projectId}/parcel-aids`)
    .set("Authorization", `Bearer ${createTestAccessToken(user)}`);

const expectApiError = (response: { body: unknown }) => {
  expect(response.body).toEqual({
    success: false,
    message: expect.any(String),
  });
};

describe("project parcel access", () => {
  it("allows a project manager to view a parcel in their assigned project", async () => {
    const manager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const { project, aid } = await createProjectParcel(manager.id);

    const response = await getProjectParcel(project.id, aid.id, manager).expect(200);

    expect(response.body.data.projectId).toBe(project.id.toString());
    expect(response.body.data.parcelTemplateId).toBe(aid.parcelTemplateId.toString());
  });

  it("forbids project managers from viewing another manager's project parcels", async () => {
    const manager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const otherManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const { project, aid } = await createProjectParcel(manager.id);

    const response = await getProjectParcel(project.id, aid.id, otherManager).expect(403);
    expectApiError(response);
  });

  it.each([
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.INVENTORY_MANAGER,
  ])("allows %s to view the project parcel", async (role) => {
    const branch = role === UserRole.BRANCH_MANAGER ? await createTestBranch() : undefined;
    const user = await createTestUser({
      role,
      ...(branch && { branchId: branch.id }),
    });
    const { project, aid } = await createProjectParcel();

    await getProjectParcel(project.id, aid.id, user).expect(200);
  });

  it("scopes project parcel lists and details to a branch manager's inventories", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const otherBranch = await createTestBranch();
    const branchInventory = await createTestInventory(branch.id, admin.id);
    const otherInventory = await createTestInventory(otherBranch.id, admin.id);
    const template = await createTestParcelTemplate(admin.id);
    const project = await createTestProject(admin.id);
    const aid = await createTestProjectParcelAid({
      projectId: project.id,
      parcelTemplateId: template.id,
      targetQuantity: 5,
      status: "ACTIVE",
      allocations: [
        { inventoryId: branchInventory.id, availableQuantity: 2 },
        { inventoryId: otherInventory.id, availableQuantity: 3 },
      ],
    });
    await createTestInventoryParcel(branchInventory.id, template.id, 4);
    await createTestInventoryParcel(otherInventory.id, template.id, 6);
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER, branchId: branch.id });

    const response = await getProjectParcels(project.id, branchManager).expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].allocations).toHaveLength(1);
    expect(response.body.data[0].allocations[0]).toMatchObject({
      inventoryId: branchInventory.id.toString(),
      availableQuantity: 2,
      inventoryStock: { quantity: 4 },
      inventory: { branchId: branch.id.toString() },
    });

    const detailResponse = await getProjectParcel(project.id, aid.id, branchManager).expect(200);
    expect(detailResponse.body.data.allocations).toHaveLength(1);
    expect(detailResponse.body.data.allocations[0]).toMatchObject({
      inventoryId: branchInventory.id.toString(),
      availableQuantity: 2,
      inventoryStock: { quantity: 4 },
      inventory: { branchId: branch.id.toString() },
    });
  });

  it("denies finance managers access to project parcel allocations", async () => {
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const { project } = await createProjectParcel();

    const response = await getProjectParcels(project.id, financeManager).expect(403);
    expectApiError(response);
  });
});
