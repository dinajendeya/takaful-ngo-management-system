import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";
import { signAccessToken } from "../../../../../src/common/utils/jwt.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { createTestDonation } from "../../../../builders/donation.builder.js";
import { createTestDonor } from "../../../../builders/donor.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("donation detail access", () => {
  it("allows a donor to view their own donation", async () => {
    const donor = await createTestDonor();
    const donation = await createTestDonation(donor.id);
    const token = signAccessToken({
      sub: donor.id.toString(),
      principalType: PrincipalType.DONOR,
      sessionVersion: 0,
    });

    const response = await request(app)
      .get(`/api/donations/${donation.id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(response.body.data.id).toBe(donation.id.toString());
  });

  it("forbids a donor from viewing another donor's donation", async () => {
    const owner = await createTestDonor();
    const otherDonor = await createTestDonor();
    const donation = await createTestDonation(owner.id);
    const token = signAccessToken({
      sub: otherDonor.id.toString(),
      principalType: PrincipalType.DONOR,
      sessionVersion: 0,
    });

    const response = await request(app)
      .get(`/api/donations/${donation.id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(403);

    expect(response.body.data).toBeUndefined();
  });

  it("continues to allow admins while rejecting other user roles", async () => {
    const donor = await createTestDonor();
    const donation = await createTestDonation(donor.id);
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });

    await request(app)
      .get(`/api/donations/${donation.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);

    await request(app)
      .get(`/api/donations/${donation.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(403);
  });
});
