import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  DonorAccountStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";
import {
  createTestDonor,
  createTestDonorAccessToken,
  createTestDonorAccount,
} from "../../../../builders/donor.builder.js";

describe("donor account closure", () => {
  it("allows donors to add an account in a supported currency", async () => {
    const donor = await createTestDonor();
    const response = await request(app)
      .post("/api/donors/me/accounts")
      .set("Authorization", `Bearer ${createTestDonorAccessToken(donor)}`)
      .send({ currency: "JOD" })
      .expect(201);

    expect(response.body.data.currency).toBe("JOD");
    const accountId = BigInt(response.body.data.id);
    await expect(prisma.donorAccount.findUniqueOrThrow({
      where: { id: accountId },
    })).resolves.toMatchObject({
      donorId: donor.id,
      currency: "JOD",
      status: DonorAccountStatus.ACTIVE,
    });
    await expect(prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.DONOR_ACCOUNT,
        entityId: accountId,
        action: AuditAction.CREATE,
      },
    })).resolves.toMatchObject({
      newValues: expect.objectContaining({ currency: "JOD" }),
    });
  });

  it("allows donor and finance manager account reads while enforcing account ownership", async () => {
    const donor = await createTestDonor();
    const account = await createTestDonorAccount(donor.id);
    const otherDonor = await createTestDonor();
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER });

    await request(app)
      .get(`/api/donors/me/accounts/${account.id}`)
      .set("Authorization", `Bearer ${createTestDonorAccessToken(donor)}`)
      .expect(200);
    await request(app)
      .get(`/api/donors/me/accounts/${account.id}`)
      .set("Authorization", `Bearer ${createTestDonorAccessToken(otherDonor)}`)
      .expect(403);
    await request(app)
      .get(`/api/donors/${donor.id}/accounts`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(200);
    await request(app)
      .get(`/api/donors/${donor.id}/accounts/${account.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(200);
    await request(app)
      .get(`/api/donors/${otherDonor.id}/accounts/${account.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(404);
    await request(app)
      .get(`/api/donors/${donor.id}/accounts/${account.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .expect(403);
    await request(app)
      .patch(`/api/donors/${donor.id}/accounts/${account.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send({ flagged: true, flaggedReason: "Needs review" })
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.status).toBe(DonorAccountStatus.SUSPENDED);
        expect(body.data.suspendedReason).toBe("Needs review");
      });
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        entityType: AuditEntityType.DONOR_ACCOUNT,
        entityId: account.id,
        action: AuditAction.SUSPEND,
      },
    });
    expect(audit.oldValues).toMatchObject({ status: DonorAccountStatus.ACTIVE });
    expect(audit.newValues).toMatchObject({
      status: DonorAccountStatus.SUSPENDED,
      suspendedReason: "Needs review",
    });
  });

  it("allows the donor to close their own account", async () => {
    const donor = await createTestDonor();
    const account = await createTestDonorAccount(donor.id);

    const response = await request(app)
      .patch(`/api/donors/me/accounts/${account.id}`)
      .set("Authorization", `Bearer ${createTestDonorAccessToken(donor)}`)
      .send({ status: DonorAccountStatus.CLOSED })
      .expect(200);

    expect(response.body.data.status).toBe(DonorAccountStatus.CLOSED);
    await expect(prisma.donorAccount.findUniqueOrThrow({
      where: { id: account.id },
    })).resolves.toMatchObject({ status: DonorAccountStatus.CLOSED });
  });
});
