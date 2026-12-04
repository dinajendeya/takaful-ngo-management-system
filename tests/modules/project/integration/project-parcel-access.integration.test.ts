import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";
import { createTestParcelTemplate } from "../../../builders/parcel.builder.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const createProjectParcel = async (projectManagerId?: bigint) => {
  const admin = await createTestUser({ role: UserRole.ADMIN });
  const template = await createTestParcelTemplate(admin.id);
  const project = await createTestProject(admin.id, {
    ...(projectManagerId !== undefined && { projectManagerId }),
    parcels: [{ parcelTemplateId: template.id, targetQuantity: 5 }],
  });
  return { admin, project, template };
};

const getProjectParcel = (projectId: bigint, parcelTemplateId: bigint, user: Parameters<typeof createTestAccessToken>[0]) =>
  request(app)
    .get(`/api/projects/${projectId}/parcels/${parcelTemplateId}`)
    .set("Authorization", `Bearer ${createTestAccessToken(user)}`);

describe("project parcel access", () => {
  it("allows a project manager to view a parcel in their assigned project", async () => {
    const manager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const { project, template } = await createProjectParcel(manager.id);

    const response = await getProjectParcel(project.id, template.id, manager).expect(200);

    expect(response.body.data.projectId).toBe(project.id.toString());
    expect(response.body.data.parcelTemplateId).toBe(template.id.toString());
  });

  it("hides project parcels belonging to another project manager", async () => {
    const manager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const otherManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const { project, template } = await createProjectParcel(manager.id);

    const response = await getProjectParcel(project.id, template.id, otherManager).expect(404);

    expect(response.body.data).toBeUndefined();
  });

  it.each([
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.INVENTORY_MANAGER,
  ])("allows %s to view the project parcel", async (role) => {
    const user = await createTestUser({ role });
    const { project, template } = await createProjectParcel();

    await getProjectParcel(project.id, template.id, user).expect(200);
  });
});
