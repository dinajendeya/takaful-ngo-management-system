import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  ProjectStatus,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestProject } from "../../../builders/project.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const apply = (email: string) =>
  request(app).post("/api/volunteers/apply").send({
    fullName: "Volunteer Applicant",
    email,
    phone: "+970599123456",
    skills: "First aid",
  });

describe("Volunteer lifecycle", () => {
  it("supports public application and pending-only cancellation with email ownership", async () => {
    const response = await apply("applicant@example.com").expect(201);
    const volunteerId = response.body.data.id as string;
    expect(response.body).toEqual({
      success: true,
      data: expect.objectContaining({ id: volunteerId, email: "applicant@example.com" }),
    });
    expect(response.body.data.status).toBe("PENDING");

    const volunteer = await prisma.volunteer.findUniqueOrThrow({
      where: { id: BigInt(volunteerId) },
    });
    expect(volunteer.status).toBe("PENDING");

    const applicationAudit = await prisma.auditLog.findFirst({
      where: {
        entityType: AuditEntityType.VOLUNTEER,
        entityId: BigInt(volunteerId),
        action: AuditAction.CREATE,
      },
    });
    expect(applicationAudit?.principalType).toBe("VOLUNTEER");
    expect(applicationAudit?.userId).toBe(BigInt(volunteerId));

    await request(app)
      .patch(`/api/volunteers/${volunteerId}/cancel`)
      .send({ email: "someone-else@example.com" })
      .expect(403);

    const cancelled = await request(app)
      .patch(`/api/volunteers/${volunteerId}/cancel`)
      .send({ email: "applicant@example.com" })
      .expect(200);
    expect(cancelled.body.data.status).toBe("CANCELLED");

    await request(app)
      .patch(`/api/volunteers/${volunteerId}/cancel`)
      .send({ email: "applicant@example.com" })
      .expect(400);

    const invalid = await apply("not-an-email").expect(400);
    expect(invalid.body.success).toBe(false);
  });

  it("reviews applications and scopes project-manager assignment and listing", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const manager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const otherManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const ownProject = await createTestProject(admin.id, { projectManagerId: manager.id });
    const otherProject = await createTestProject(admin.id, { projectManagerId: otherManager.id });
    const application = await apply("approved@example.com").expect(201);
    const volunteerId = application.body.data.id as string;
    const adminToken = `Bearer ${createTestAccessToken(admin)}`;
    const managerToken = `Bearer ${createTestAccessToken(manager)}`;
    const otherManagerToken = `Bearer ${createTestAccessToken(otherManager)}`;

    await request(app)
      .patch(`/api/volunteers/${volunteerId}/review`)
      .set("Authorization", managerToken)
      .send({ status: "APPROVED" })
      .expect(403);

    const reviewed = await request(app)
      .patch(`/api/volunteers/${volunteerId}/review`)
      .set("Authorization", adminToken)
      .send({ status: "APPROVED" })
      .expect(200);
    expect(reviewed.body).toEqual({
      success: true,
      data: expect.objectContaining({ id: volunteerId, status: "APPROVED" }),
    });
    const approvedVolunteer = await prisma.volunteer.findUniqueOrThrow({
      where: { id: BigInt(volunteerId) },
    });
    expect(approvedVolunteer.status).toBe("APPROVED");

    const approvedAudit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.VOLUNTEER,
        entityId: BigInt(volunteerId),
        action: AuditAction.APPROVE,
      },
    });
    expect(approvedAudit.userId).toBe(admin.id);

    const assigned = await request(app)
      .post(`/api/volunteers/${volunteerId}/assign`)
      .set("Authorization", managerToken)
      .send({ projectId: ownProject.id.toString() })
      .expect(201);
    expect(assigned.body).toEqual({
      success: true,
      data: expect.objectContaining({
        volunteer: expect.objectContaining({ id: volunteerId }),
        project: expect.objectContaining({ id: ownProject.id.toString() }),
      }),
    });

    const assignment = await prisma.volunteerAssignment.findUniqueOrThrow({
      where: {
        volunteerId_projectId: { volunteerId: BigInt(volunteerId), projectId: ownProject.id },
      },
    });

    await request(app)
      .post(`/api/volunteers/${volunteerId}/assign`)
      .set("Authorization", managerToken)
      .send({ projectId: ownProject.id.toString() })
      .expect(409);

    await request(app)
      .post(`/api/volunteers/${volunteerId}/assign`)
      .set("Authorization", managerToken)
      .send({ projectId: otherProject.id.toString() })
      .expect(403);

    const ownList = await request(app)
      .get("/api/volunteers")
      .set("Authorization", managerToken)
      .expect(200);
    expect(ownList.body.data).toHaveLength(1);
    expect(ownList.body.data[0].assignments).toHaveLength(1);

    const otherList = await request(app)
      .get("/api/volunteers")
      .set("Authorization", otherManagerToken)
      .expect(200);
    expect(otherList.body.data).toHaveLength(0);

    const assignmentAudit = await prisma.auditLog.findFirst({
      where: {
        entityType: AuditEntityType.VOLUNTEER_ASSIGNMENT,
        action: AuditAction.ASSIGN,
        entityId: assignment.id,
      },
    });
    expect(assignmentAudit?.userId).toBe(manager.id);
  });

  it("rejects invalid roles and inactive project assignments", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const projectManager = await createTestUser({ role: UserRole.PROJECT_MANAGER });
    const applicant = await apply("pending@example.com").expect(201);
    const volunteerId = applicant.body.data.id as string;
    const inactiveProject = await createTestProject(admin.id, {
      status: ProjectStatus.COMPLETED,
      projectManagerId: projectManager.id,
    });

    await request(app)
      .patch(`/api/volunteers/${volunteerId}/review`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({ status: "APPROVED" })
      .expect(200);

    await request(app)
      .post(`/api/volunteers/${volunteerId}/assign`)
      .set("Authorization", `Bearer ${createTestAccessToken(projectManager)}`)
      .send({ projectId: inactiveProject.id.toString() })
      .expect(400);

    await request(app).get("/api/volunteers").expect(401);
  });
});
