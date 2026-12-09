import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  DonorAccountStatus,
  DonorType,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("admin donor creation", () => {
  it("creates a donor and the selected currency account", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const email = `admin-create-${randomUUID()}@test.com`;

    const response = await request(app)
      .post("/api/donors")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send({
        name: "Admin Created Organization",
        contactPerson: "Admin Contact",
        phone: `05${randomUUID().replace(/-/g, "").slice(0, 8)}`,
        email,
        password: "StrongPass1!",
        donorType: DonorType.ORGANIZATION,
        currency: "ILS",
      })
      .expect(201);

    expect(response.body.data.email).toBe(email);
    const donor = await prisma.donor.findUniqueOrThrow({
      where: { email },
      include: { accounts: true },
    });
    expect(donor.accounts).toHaveLength(1);
    const [donorAccount] = donor.accounts;
    if (!donorAccount) throw new Error("Created donor account was not returned");
    expect(donorAccount).toMatchObject({
      currency: "ILS",
      status: DonorAccountStatus.ACTIVE,
    });
    await expect(prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.DONOR_ACCOUNT,
        entityId: donorAccount.id,
        action: AuditAction.CREATE,
      },
    })).resolves.toMatchObject({
      newValues: expect.objectContaining({ currency: "ILS" }),
    });
  });
});
