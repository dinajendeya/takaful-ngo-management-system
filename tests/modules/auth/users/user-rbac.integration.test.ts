import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const createUserPayload = (email: string, role: UserRole) => ({
  fullName: "HR Managed User",
  email,
  role,
});

describe("HR user-management RBAC", () => {
  it("allows HR to create non-admin employees and rejects admin or HR accounts", async () => {
    const hr = await createTestUser({ role: UserRole.HR });
    const token = `Bearer ${createTestAccessToken(hr)}`;

    for (const [email, role] of [
      ["hr-finance@example.com", UserRole.FINANCE_MANAGER],
      ["hr-distributor@example.com", UserRole.DISTRIBUTOR],
    ] as const) {
      const created = await request(app)
        .post("/api/users")
        .set("Authorization", token)
        .send(createUserPayload(email, role))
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
        .send(createUserPayload(email, role))
        .expect(403);
      expect(rejected.body).toEqual({
        success: false,
        message: "HR cannot manage admin accounts",
      });
    }
  });

  it("allows HR to update non-admin employees but not admin or HR accounts", async () => {
    const hr = await createTestUser({ role: UserRole.HR });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const peerHr = await createTestUser({ role: UserRole.HR });
    const token = `Bearer ${createTestAccessToken(hr)}`;

    const updated = await request(app)
      .patch(`/api/users/${financeManager.id}`)
      .set("Authorization", token)
      .send({ fullName: "Updated Finance Manager" })
      .expect(200);
    expect(updated.body.data).toMatchObject({ id: financeManager.id.toString() });
    expect(updated.body.data.fullName).toBe("Updated Finance Manager");

    for (const target of [admin, peerHr]) {
      const response = await request(app)
        .patch(`/api/users/${target.id}`)
        .set("Authorization", token)
        .send({ fullName: "Should Not Change" })
        .expect(403);
      expect(response.body).toEqual({
        success: false,
        message: "HR cannot manage admin accounts",
      });
    }

    const updatedFinanceUser = await prisma.user.findUniqueOrThrow({
      where: { id: financeManager.id },
    });
    expect(updatedFinanceUser.fullName).toBe("Updated Finance Manager");
    expect(await prisma.user.findUniqueOrThrow({ where: { id: admin.id } }).then((user) => user.fullName))
      .toBe(admin.fullName);
  });

  it("allows HR to activate and deactivate employee accounts", async () => {
    const hr = await createTestUser({ role: UserRole.HR });
    const employee = await createTestUser({
      role: UserRole.DISTRIBUTOR,
      isActive: false,
    });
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
  });
});
