import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

const expectApiError = (response: { body: unknown }) => {
  expect(response.body).toEqual({
    success: false,
    message: expect.any(String),
  });
};

const contractPayload = (userId: string) => ({
  userId,
  baseAmount: 2_500,
  currency: "USD",
  effectiveFrom: "2024-01-01",
  effectiveTo: null,
});

describe("salary contract lifecycle", () => {
  it("allows administrators and finance managers to create contracts and rejects other roles", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const hr = await createTestUser({ role: UserRole.HR });
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const adminContractUser = await createTestUser();
    const hrContractUser = await createTestUser();
    const financeContractUser = await createTestUser();

    await request(app)
      .post("/api/salaries/contracts")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send(contractPayload(adminContractUser.id.toString()))
      .expect(201);

    const hrContract = await request(app)
      .post("/api/salaries/contracts")
      .set("Authorization", `Bearer ${createTestAccessToken(hr)}`)
      .send(contractPayload(hrContractUser.id.toString()))
      .expect(201);
    expect(hrContract.body.success).toBe(true);

    await request(app)
      .post("/api/salaries/contracts")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .send(contractPayload(financeContractUser.id.toString()))
      .expect(201);

    const rejected = await request(app)
      .post("/api/salaries/contracts")
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .send(contractPayload(adminContractUser.id.toString()))
      .expect(403);
    expectApiError(rejected);
  });

  it("allows HR to view salary contracts", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const hr = await createTestUser({ role: UserRole.HR });
    const employee = await createTestUser();
    await request(app)
      .post("/api/salaries/contracts")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send(contractPayload(employee.id.toString()))
      .expect(201);

    const response = await request(app)
      .get(`/api/salaries/contracts/${employee.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(hr)}`)
      .expect(200);
    expect(response.body.data).toMatchObject({
      userId: employee.id.toString(),
      currency: "USD",
    });
  });

  it("returns the active contract for the requested user", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const user = await createTestUser();
    await request(app)
      .post("/api/salaries/contracts")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .send(contractPayload(user.id.toString()))
      .expect(201);

    const response = await request(app)
      .get(`/api/salaries/contracts/${user.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);

    expect(response.body.data).toMatchObject({
      userId: user.id.toString(),
      baseAmount: "2500",
      currency: "USD",
    });
  });
});
