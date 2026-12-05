import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { DonorAccountStatus } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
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
    await expect(prisma.donorAccount.findUniqueOrThrow({
      where: { id: BigInt(response.body.data.id) },
    })).resolves.toMatchObject({
      donorId: donor.id,
      currency: "JOD",
      status: DonorAccountStatus.ACTIVE,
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
