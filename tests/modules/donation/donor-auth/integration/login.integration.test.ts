import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { DonorType } from "../../../../../src/generated/prisma/enums.js";

describe("donor login", () => {
  it("returns access and refresh tokens for valid credentials", async () => {
    const email = `login-${randomUUID()}@test.com`;
    const password = "StrongPass1";
    const registration = await request(app)
      .post("/api/donorAuth/register")
      .send({
        name: "Login Test Organization",
        contactPerson: "Login Contact",
        phone: `05${randomUUID().replace(/-/g, "").slice(0, 8)}`,
        email,
        password,
        donorType: DonorType.ORGANIZATION,
      });
    expect(registration.status, registration.text).toBe(201);

    const response = await request(app)
      .post("/api/donorAuth/login")
      .send({ email, password })
      .expect(200);

    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(response.body.data.refreshToken).toEqual(expect.any(String));
  });
});
