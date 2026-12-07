import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";

describe("financial account creation concurrency", () => {
  it("allows only one simultaneous creation of the same name/currency pair", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const token = createTestAccessToken(admin);
    const name = `Concurrent account ${randomUUID()}`;
    const createAccount = () =>
      request(app)
        .post("/api/financial/accounts")
        .set("Authorization", `Bearer ${token}`)
        .send({ name, currency: "USD" });

    const settled = await Promise.allSettled([createAccount(), createAccount()]);
    const responses = settled.map((result) => {
      if (result.status === "rejected") throw result.reason;
      return result.value;
    });

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await prisma.financialAccount.count({ where: { name, currency: "USD" } })).toBe(1);
    expect(responses.find((response) => response.status === 409)?.body).toEqual({
      success: false,
      message: "A financial account with this name and currency already exists",
    });
  });
});
