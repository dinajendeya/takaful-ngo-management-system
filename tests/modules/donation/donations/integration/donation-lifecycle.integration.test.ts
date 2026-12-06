import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import {
  CategoryType,
  DonationDetailStatus,
  DonationStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestDonor, createTestDonorAccessToken, createTestDonorAccount } from "../../../../builders/donor.builder.js";
import { createTestCategory, createTestItem } from "../../../../builders/item.builder.js";
import { createTestDonation } from "../../../../builders/donation.builder.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { createTestUser } from "../../../../builders/user.builder.js";

describe("donation lifecycle", () => {
  it("creates a monetary donation as pending", async () => {
    const donor = await createTestDonor();
    const donorAccount = await createTestDonorAccount(donor.id, "ILS");

    const response = await request(app)
      .post("/api/donations")
      .set("Authorization", `Bearer ${createTestDonorAccessToken(donor)}`)
      .send({
        monetary: { amount: 125, donorAccountId: donorAccount.id.toString() },
        note: "Emergency food assistance",
      })
      .expect(201);

    const donation = await prisma.donation.findUniqueOrThrow({
      where: { id: BigInt(response.body.data.id) },
      include: { monetary: true },
    });
    expect(donation.status).toBe(DonationStatus.PENDING);
    expect(donation.monetary).toMatchObject({
      status: DonationDetailStatus.PENDING,
      donorAccountId: donorAccount.id,
    });
    expect(donation.monetary?.amount.toString()).toBe("125");
  });

  it("cancels the whole pending donation and all of its details", async () => {
    const donor = await createTestDonor();
    const donorAccount = await createTestDonorAccount(donor.id);
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const item = await createTestItem(category.id);
    const parcelTemplate = await createTestParcelTemplate(admin.id);
    const donation = await createTestDonation(donor.id, {
      monetary: { amount: 60, donorAccountId: donorAccount.id },
      pledgedItems: [{ itemId: item.id, quantity: 2 }],
      pledgedParcels: [{ parcelTemplateId: parcelTemplate.id, quantity: 1 }],
    });

    const response = await request(app)
      .patch(`/api/donations/${donation.id}/cancel`)
      .set("Authorization", `Bearer ${createTestDonorAccessToken(donor)}`)
      .expect(200);

    expect(response.body.data.status).toBe(DonationStatus.CANCELLED);
    const cancelledDonation = await prisma.donation.findUniqueOrThrow({
      where: { id: donation.id },
      include: { monetary: true, pledgedItems: true, pledgedParcels: true },
    });
    expect(cancelledDonation.status).toBe(DonationStatus.CANCELLED);
    expect(cancelledDonation.monetary?.status).toBe(DonationDetailStatus.CANCELLED);
    expect(cancelledDonation.pledgedItems.map((pledge) => pledge.status)).toEqual([
      DonationDetailStatus.CANCELLED,
    ]);
    expect(cancelledDonation.pledgedParcels.map((pledge) => pledge.status)).toEqual([
      DonationDetailStatus.CANCELLED,
    ]);
  });
});
