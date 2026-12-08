import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

describe("financial account lifecycle", () => {
  it("allows finance managers, denies branch managers, and enforces name/currency uniqueness", async () => {
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const branchManager = await createTestUser({ role: UserRole.BRANCH_MANAGER });
    const token = createTestAccessToken(financeManager);
    const name = `Operations ${randomUUID()}`;

    const created = await request(app)
      .post("/api/financial/accounts")
      .set("Authorization", `Bearer ${token}`)
      .send({ name, currency: "USD" })
      .expect(201);
    const accountId = BigInt(created.body.data.id);

    expect(await prisma.financialAccount.findUnique({ where: { id: accountId } }))
      .toMatchObject({ name, currency: "USD" });

    await request(app)
      .post("/api/financial/accounts")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: `${name} - second account`, currency: "USD" })
      .expect(201);

    await request(app)
      .post("/api/financial/accounts")
      .set("Authorization", `Bearer ${token}`)
      .send({ name, currency: "ILS" })
      .expect(201);

    const duplicate = await request(app)
      .post("/api/financial/accounts")
      .set("Authorization", `Bearer ${token}`)
      .send({ name, currency: "USD" })
      .expect(409);
    expect(duplicate.body).toEqual({
      success: false,
      message: "A financial account with this name and currency already exists",
    });

    const forbidden = await request(app)
      .post("/api/financial/accounts")
      .set("Authorization", `Bearer ${createTestAccessToken(branchManager)}`)
      .send({ name: `Unauthorized ${randomUUID()}`, currency: "USD" })
      .expect(403);
    expect(forbidden.body).toEqual({ success: false, message: "Forbidden" });
  });
});
