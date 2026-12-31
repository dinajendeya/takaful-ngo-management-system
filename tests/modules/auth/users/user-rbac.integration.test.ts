import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../builders/branch.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const createUserPayload = (email: string, role: UserRole, branchId: string) => ({
  fullName: "HR Managed User",
  email,
  role,
  branchId,
});

describe("HR user-management RBAC", () => {
  it("allows HR to create any regular employee role and rejects ADMIN or HR roles", async () => {
    const branch = await createTestBranch();
    const hr = await createTestUser({ role: UserRole.HR });
    const token = `Bearer ${createTestAccessToken(hr)}`;

    for (const [email, role] of [
      ["hr-finance@example.com", UserRole.FINANCE_MANAGER],
      ["hr-distributor@example.com", UserRole.DISTRIBUTOR],
    ] as const) {
      const created = await request(app)
        .post("/api/users")
        .set("Authorization", token)
        .send(createUserPayload(email, role, branch.id.toString()))
        .expect(201);
      expect(created.body.success).toBe(true);
      expect(created.body.data).toMatchObject({ email, role });
    }

    for (const [email, role] of [
      ["hr-admin@example.com", UserRole.ADMIN],
      ["hr-peer@example.com", UserRole.HR],
    ] as const) {
      const rejected = await request(app)
        .post("/api/users")
        .set("Authorization", token)
        .send(createUserPayload(email, role, branch.id.toString()))
        .expect(403);
      expect(rejected.body).toEqual({
        success: false,
        message: "Forbidden",
      });
    }
  });

  it("limits HR user visibility to HR and regular employee accounts", async () => {
    const hr = await createTestUser({ role: UserRole.HR });
    const employee = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const admin = await createTestUser({ role: UserRole.ADMIN });
    await createTestUser({ role: UserRole.HR });
    const token = `Bearer ${createTestAccessToken(hr)}`;

    const list = await request(app)
      .get("/api/users")
      .set("Authorization", token)
      .expect(200);
    expect(list.body.data.map((user: { role: UserRole }) => user.role)).not.toContain(UserRole.ADMIN);
    expect(list.body.meta.total).toBeGreaterThanOrEqual(2);

    await request(app)
      .get(`/api/users/${employee.id}`)
      .set("Authorization", token)
      .expect(200);
    await request(app)
      .get(`/api/users/${admin.id}`)
      .set("Authorization", token)
      .expect(403);
  });

  it("allows only permitted profile fields based on the target's current role", async () => {
    const hr = await createTestUser({ role: UserRole.HR });
    const employee = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const peerHr = await createTestUser({ role: UserRole.HR });
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const token = `Bearer ${createTestAccessToken(hr)}`;

    await request(app)
      .patch(`/api/users/${employee.id}`)
      .set("Authorization", token)
      .send({ fullName: "Updated Employee", email: "updated-employee@example.com", phone: "0501234567" })
      .expect(200);
    await request(app)
      .patch(`/api/users/${employee.id}`)
      .set("Authorization", token)
      .send({ role: UserRole.ADMIN })
      .expect(403);
    await request(app)
      .patch(`/api/users/${peerHr.id}`)
      .set("Authorization", token)
      .send({ fullName: "Updated HR", phone: "0501234567" })
      .expect(200);
    await request(app)
      .patch(`/api/users/${peerHr.id}`)
      .set("Authorization", token)
      .send({ email: "updated-hr@example.com" })
      .expect(403);
    await request(app)
      .patch(`/api/users/${admin.id}`)
      .set("Authorization", token)
      .send({ fullName: "Should Not Change" })
      .expect(403);

    expect((await prisma.user.findUniqueOrThrow({ where: { id: employee.id } })).role)
      .toBe(UserRole.FINANCE_MANAGER);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).fullName)
      .toBe(admin.fullName);
  });

  it("revokes existing access tokens when a user's role changes", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const employee = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const adminToken = `Bearer ${createTestAccessToken(admin)}`;
    const employeeToken = `Bearer ${createTestAccessToken(employee)}`;

    await request(app)
      .patch(`/api/users/${employee.id}`)
      .set("Authorization", adminToken)
      .send({ role: UserRole.FIELD_RESEARCHER })
      .expect(200);

    const updatedEmployee = await prisma.user.findUniqueOrThrow({
      where: { id: employee.id },
    });
    expect(updatedEmployee.sessionVersion).toBe(employee.sessionVersion + 1);
    expect(updatedEmployee.refreshToken).toBeNull();
    await request(app)
      .get("/api/users/me")
      .set("Authorization", employeeToken)
      .expect(401);
  });

  it("allows HR to activate/deactivate regular employees but not HR or ADMIN accounts", async () => {
    const hr = await createTestUser({ role: UserRole.HR });
    const employee = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      isActive: false,
    });
    const peerHr = await createTestUser({ role: UserRole.HR, isActive: false });
    const admin = await createTestUser({ role: UserRole.ADMIN, isActive: false });
    const token = `Bearer ${createTestAccessToken(hr)}`;

    const activated = await request(app)
      .patch(`/api/users/${employee.id}/activate`)
      .set("Authorization", token)
      .expect(200);
    expect(activated.body.data.isActive).toBe(true);

    const deactivated = await request(app)
      .patch(`/api/users/${employee.id}/deactivate`)
      .set("Authorization", token)
      .expect(200);
    expect(deactivated.body.data.isActive).toBe(false);
    const updatedEmployee = await prisma.user.findUniqueOrThrow({
      where: { id: employee.id },
    });
    expect(updatedEmployee.sessionVersion).toBe(employee.sessionVersion + 2);

    for (const target of [peerHr, admin]) {
      await request(app)
        .patch(`/api/users/${target.id}/activate`)
        .set("Authorization", token)
        .expect(403);
      await request(app)
        .patch(`/api/users/${target.id}/deactivate`)
        .set("Authorization", token)
        .expect(403);
    }

    const statusPayload = await request(app)
      .patch(`/api/users/${employee.id}`)
      .set("Authorization", token)
      .send({ isActive: false })
      .expect(400);
    expect(statusPayload.body.success).toBe(false);
  });
});
