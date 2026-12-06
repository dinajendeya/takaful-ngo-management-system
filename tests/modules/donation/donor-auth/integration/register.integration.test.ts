import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { DonorType } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";

describe("donor registration", () => {
  it("creates the donor and a default USD account", async () => {
    const email = `register-${randomUUID()}@test.com`;
    const password = "StrongPass1";
    const response = await request(app)
      .post("/api/donorAuth/register")
      .send({
        name: "Registration Test Organization",
        contactPerson: "Registration Contact",
        phone: `05${randomUUID().replace(/-/g, "").slice(0, 8)}`,
        email,
        password,
        donorType: DonorType.ORGANIZATION,
      });
    expect(response.status, response.text).toBe(201);

    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(response.body.data.refreshToken).toEqual(expect.any(String));

    const donor = await prisma.donor.findUniqueOrThrow({
      where: { email },
      include: { accounts: true },
    });
    expect(donor.passwordHash).not.toBe(password);
    expect(donor.accounts.map((account) => account.currency)).toEqual(["USD"]);
  });
});
