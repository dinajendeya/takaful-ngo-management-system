import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  ProjectParcelStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { createTestProject } from "../../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

const expectApiError = (response: { body: unknown }) => {
  expect(response.body).toEqual({
    success: false,
    message: expect.any(String),
  });
};

describe("project parcel aid CRUD", () => {
  it("allows inventory managers to manage aid targets and scopes project-manager reads", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const inventoryManager = await createTestUser({ role: UserRole.INVENTORY_MANAGER });
    const branch = await createTestBranch();
    const branchManager = await createTestUser({
      role: UserRole.BRANCH_MANAGER,
      branchId: branch.id,
    });
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const otherProjectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const project = await createTestProject(admin.id, { projectManagerId: projectManager.id });
    const otherProject = await createTestProject(admin.id, { projectManagerId: otherProjectManager.id });
    const template = await createTestParcelTemplate(admin.id);
    const url = `/api/projects/${project.id}/parcel-aids`;

    const createdResponse = await request(app)
      .post(url)
      .set("Authorization", `Bearer ${createTestAccessToken(inventoryManager)}`)
      .send({ parcelTemplateId: template.id.toString(), targetQuantity: 8 })
      .expect(201);
    const aidId = createdResponse.body.data.id as string;
    await expect(prisma.auditLog.findFirstOrThrow({
      where: {
        entityId: BigInt(aidId),
        entityType: AuditEntityType.PROJECT_PARCEL_AID,
        action: AuditAction.CREATE,
      },
    })).resolves.toMatchObject({
      newValues: expect.objectContaining({ targetQuantity: 8 }),
    });

    for (const role of [
      UserRole.BRANCH_MANAGER,
      UserRole.FINANCE_MANAGER,
      UserRole.DISTRIBUTOR,
      UserRole.PROJECT_MANAGER,
    ]) {
      const user = await createTestUser({ role });
      const deniedCreate = await request(app)
        .post(url)
        .set("Authorization", `Bearer ${createTestAccessToken(user)}`)
        .send({ parcelTemplateId: template.id.toString(), targetQuantity: 3 })
        .expect(403);
      expectApiError(deniedCreate);
    }

    await request(app)
      .get(url)
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(200);
    await request(app)
      .get(`${url}/${aidId}`)
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(200);
    const unscopedAid = await request(app)
      .get(`${url}/${aidId}`)
      .set("Authorization", `Bearer ${createTestAccessToken(otherProjectManager)}`)
      .expect(403);
    expectApiError(unscopedAid);
    const unscopedProject = await request(app)
      .get(`/api/projects/${otherProject.id}/parcel-aids`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .expect(403);
    expectApiError(unscopedProject);
    const deniedUpdate = await request(app)
      .patch(`${url}/${aidId}`)
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .send({ targetQuantity: 10 })
      .expect(403);
    expectApiError(deniedUpdate);

    const updatedResponse = await request(app)
      .patch(`${url}/${aidId}`)
      .set("Authorization", `Bearer ${createTestAccessToken(inventoryManager)}`)
      .send({ targetQuantity: 10 })
      .expect(200);
    expect(updatedResponse.body.data.targetQuantity).toBe(10);
    const updateAudit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityId: BigInt(aidId),
        entityType: AuditEntityType.PROJECT_PARCEL_AID,
        action: AuditAction.UPDATE,
      },
    });
    expect(updateAudit.oldValues).toMatchObject({
      projectParcel: { targetQuantity: 8 },
    });
    expect(updateAudit.newValues).toMatchObject({
      projectParcel: { targetQuantity: 10 },
    });

    const cancelledResponse = await request(app)
      .patch(`${url}/${aidId}/cancel`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);
    expect(cancelledResponse.body.data.status).toBe(ProjectParcelStatus.CANCELLED);
  });
});

