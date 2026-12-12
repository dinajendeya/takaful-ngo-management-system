import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { UserRole, VolunteerStatus } from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

describe("Volunteer assignment concurrency", () => {
  it("creates only one assignment when duplicate requests race", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const manager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const project = await createTestProject(admin.id, { projectManagerId: manager.id });
    const application = await request(app)
      .post("/api/volunteers/apply")
      .send({
        fullName: "Concurrent Volunteer",
        email: "concurrent-volunteer@example.com",
        phone: "+970599123456",
      })
      .expect(201);
    const volunteerId = BigInt(application.body.data.id as string);

    await request(app)
      .patch(`/api/volunteers/${volunteerId}/review`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({ status: VolunteerStatus.APPROVED })
      .expect(200);

    const token = `Bearer ${createTestAccessToken(manager)}`;
    const attempts = await Promise.allSettled([
      request(app)
        .post(`/api/volunteers/${volunteerId}/assign`)
        .set("Authorization", token)
        .send({ projectId: project.id.toString() }),
      request(app)
        .post(`/api/volunteers/${volunteerId}/assign`)
        .set("Authorization", token)
        .send({ projectId: project.id.toString() }),
    ]);

    expect(attempts.every((attempt) => attempt.status === "fulfilled")).toBe(true);
    const responses = attempts.map((attempt) =>
      attempt.status === "fulfilled" ? attempt.value : undefined,
    );
    expect(responses.map((response) => response?.status).sort()).toEqual([201, 409]);

    const failedResponse = responses.find((response) => response?.status === 409);
    expect(failedResponse?.body).toEqual({
      success: false,
      message: "Volunteer is already assigned to this project",
    });
    expect(responses.find((response) => response?.status === 201)?.body.success).toBe(true);

    expect(await prisma.volunteerAssignment.count({
      where: { volunteerId, projectId: project.id },
    })).toBe(1);
  });
});
