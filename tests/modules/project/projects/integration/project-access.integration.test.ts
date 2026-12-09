import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { ProjectStatus, UserRole } from "../../../../../src/generated/prisma/enums.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

const expectApiError = (response: { body: unknown }) => {
  expect(response.body).toEqual({
    success: false,
    message: expect.any(String),
  });
};

describe("project creation access", () => {
  it.each([UserRole.ADMIN, UserRole.BRANCH_MANAGER])(
    "allows %s to create and assign a project manager, defaulting to DRAFT",
    async (role) => {
      const user = await createTestUser({ role });
      const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
      const response = await request(app)
        .post("/api/projects")
        .set("Authorization", `Bearer ${createTestAccessToken(user)}`)
        .send({
          name: `Project ${role}`,
          startDate: "2026-01-01",
          projectManagerId: projectManager.id.toString(),
        })
        .expect(201);

      expect(response.body.data).toMatchObject({
        name: `Project ${role}`,
        status: ProjectStatus.DRAFT,
        projectManagerId: projectManager.id.toString(),
      });
    },
  );

  it.each([
    UserRole.FINANCE_MANAGER,
    UserRole.INVENTORY_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  ])("rejects %s from creating or assigning a project", async (role) => {
    const user = await createTestUser({ role });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const response = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${createTestAccessToken(user)}`)
      .send({
        name: `Forbidden project ${role}`,
        startDate: "2026-01-01",
        projectManagerId: projectManager.id.toString(),
      })
      .expect(403);

    expectApiError(response);
  });
});
