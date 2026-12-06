import { describe, expect, it } from "vitest";
import {
  AuditAction,
  AuditEntityType,
  DonationDetailStatus,
  DonationStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import * as donorAuthService from "../../../../../src/modules/donation/donor-auth/donor-auth.service.js";
import * as donationService from "../../../../../src/modules/donation/donations/donation.service.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestDonation } from "../../../../builders/donation.builder.js";
import { createTestDonor, createTestDonorAccount } from "../../../../builders/donor.builder.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { createTestAuthUser, createTestUser } from "../../../../builders/user.builder.js";

describe("donor login failure audit", () => {
  it("records the attempted email and identifies the event as a failed login", async () => {
    const email = "unknown-donor@test.com";

    await expect(donorAuthService.login({ email, password: "incorrect-password" }))
      .rejects.toThrow("Invalid email or password");

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        action: AuditAction.LOGIN_FAILED,
        entityType: AuditEntityType.DONOR,
      },
    });
    expect(audit.newValues).toMatchObject({
      message: `Failed login attempt for ${email}`,
    });
  });
});

describe("receiving cancelled donations", () => {
  it("reports the cancelled state before receiving a monetary pledge", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const donor = await createTestDonor();
    const donorAccount = await createTestDonorAccount(donor.id);
    const donation = await createTestDonation(donor.id, {
      status: DonationStatus.CANCELLED,
      monetary: {
        amount: 25,
        donorAccountId: donorAccount.id,
        status: DonationDetailStatus.CANCELLED,
      },
    });

    await expect(donationService.receiveFinancial(
      donation.id.toString(),
      { destinationAccountId: "1" },
      createTestAuthUser(admin),
    )).rejects.toThrow("The donation has been cancelled");
  });

  it("reports the cancelled state before receiving inventory pledges", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const donor = await createTestDonor();
    const parcelTemplate = await createTestParcelTemplate(admin.id);
    const donation = await createTestDonation(donor.id, {
      status: DonationStatus.CANCELLED,
      pledgedParcels: [{
        parcelTemplateId: parcelTemplate.id,
        quantity: 2,
        status: DonationDetailStatus.CANCELLED,
      }],
    });

    await expect(donationService.receiveInventory(
      donation.id.toString(),
      { destinationInventoryId: "1" },
      createTestAuthUser(admin),
    )).rejects.toThrow("The donation has been cancelled");
  });
});
