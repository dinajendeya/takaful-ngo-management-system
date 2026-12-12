import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  UserRole,
  VolunteerStatus,
} from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const apply = (email: string) =>
  request(app).post("/api/volunteers/apply").send({
    fullName: "Volunteer Applicant",
    email,
    phone: "+970599123456",
  });

const approve = async (id: string, admin: Awaited<ReturnType<typeof createTestUser>>) => {
  const response = await request(app)
    .patch(`/api/volunteers/${id}/review`)
    .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
    .send({ status: VolunteerStatus.APPROVED })
    .expect(200);
  return response;
};

describe("Volunteer authorization and scoping", () => {
  it("allows public applications and limits review to admins", async () => {
    const applied = await apply("rbac-review@example.com").expect(201);
    expect(applied.body).toEqual({
      success: true,
      data: expect.objectContaining({ email: "rbac-review@example.com", status: "PENDING" }),
    });

    const admin = await createTestUser({ role: UserRole.ADMIN });
    const manager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const volunteerId = applied.body.data.id as string;

    const forbidden = await request(app)
      .patch(`/api/volunteers/${volunteerId}/review`)
      .set("Authorization", `Bearer ${createTestAccessToken(manager)}`)
      .send({ status: "APPROVED" })
      .expect(403);
    expect(forbidden.body).toEqual({ success: false, message: "Forbidden" });

    const reviewed = await approve(volunteerId, admin);
    expect(reviewed.body).toEqual({
      success: true,
      data: expect.objectContaining({ id: volunteerId, status: "APPROVED" }),
    });
  });

  it("prevents project managers from assigning volunteers outside their projects", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const managerA = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const managerB = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const projectB = await createTestProject(admin.id, { projectManagerId: managerB.id });
    const applied = await apply("out-of-scope@example.com").expect(201);
    const volunteerId = applied.body.data.id as string;
    await approve(volunteerId, admin);

    const response = await request(app)
      .post(`/api/volunteers/${volunteerId}/assign`)
      .set("Authorization", `Bearer ${createTestAccessToken(managerA)}`)
      .send({ projectId: projectB.id.toString() })
      .expect(403);
    expect(response.body).toEqual({ success: false, message: "Forbidden" });

    expect(await prisma.volunteerAssignment.count({
      where: { volunteerId: BigInt(volunteerId), projectId: projectB.id },
    })).toBe(0);
  });

  it("allows HR to review and assign volunteers to any active project", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const hr = await createTestUser({ role: UserRole.HR });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const project = await createTestProject(admin.id, { projectManagerId: projectManager.id });
    const applied = await apply("hr-assignment@example.com").expect(201);
    const volunteerId = applied.body.data.id as string;
    const hrToken = `Bearer ${createTestAccessToken(hr)}`;

    const review = await request(app)
      .patch(`/api/volunteers/${volunteerId}/review`)
      .set("Authorization", hrToken)
      .send({ status: VolunteerStatus.APPROVED })
      .expect(200);
    expect(review.body).toEqual({
      success: true,
      data: expect.objectContaining({ id: volunteerId, status: VolunteerStatus.APPROVED }),
    });

    const assignment = await request(app)
      .post(`/api/volunteers/${volunteerId}/assign`)
      .set("Authorization", hrToken)
      .send({ projectId: project.id.toString() })
      .expect(201);
    expect(assignment.body).toEqual({
      success: true,
      data: expect.objectContaining({
        volunteer: expect.objectContaining({ id: volunteerId }),
        project: expect.objectContaining({ id: project.id.toString() }),
      }),
    });

    const listed = await request(app)
      .get("/api/volunteers")
      .set("Authorization", hrToken)
      .expect(200);
    expect(listed.body.data.map((volunteer: { id: string }) => volunteer.id))
      .toContain(volunteerId);
  });

  it("lists only volunteers assigned to projects managed by the caller", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const managerA = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const managerB = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const projectA = await createTestProject(admin.id, { projectManagerId: managerA.id });
    const projectB = await createTestProject(admin.id, { projectManagerId: managerB.id });
    const volunteerA = await apply("manager-a@example.com").expect(201);
    const volunteerB = await apply("manager-b@example.com").expect(201);
    const volunteerAId = volunteerA.body.data.id as string;
    const volunteerBId = volunteerB.body.data.id as string;
    await approve(volunteerAId, admin);
    await approve(volunteerBId, admin);

    await request(app)
      .post(`/api/volunteers/${volunteerAId}/assign`)
      .set("Authorization", `Bearer ${createTestAccessToken(managerA)}`)
      .send({ projectId: projectA.id.toString() })
      .expect(201);
    await request(app)
      .post(`/api/volunteers/${volunteerBId}/assign`)
      .set("Authorization", `Bearer ${createTestAccessToken(managerB)}`)
      .send({ projectId: projectB.id.toString() })
      .expect(201);

    const response = await request(app)
      .get("/api/volunteers")
      .set("Authorization", `Bearer ${createTestAccessToken(managerA)}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.map((volunteer: { id: string }) => volunteer.id))
      .toEqual([volunteerAId]);
    expect(response.body.data[0].assignments).toHaveLength(1);
    expect(response.body.data[0].assignments[0].project.id).toBe(projectA.id.toString());

    const assignmentAudit = await prisma.auditLog.findFirst({
      where: {
        entityType: AuditEntityType.VOLUNTEER_ASSIGNMENT,
        action: AuditAction.ASSIGN,
        entityId: BigInt(response.body.data[0].assignments[0].id),
      },
    });
    expect(assignmentAudit).toMatchObject({ projectId: projectA.id });
  });
});
