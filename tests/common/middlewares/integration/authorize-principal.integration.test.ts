import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { authenticate } from "../../../../src/common/middlewares/authenticate.middleware.js";
import { authorizePrincipal } from "../../../../src/common/middlewares/authorize.middleware.js";
import { PrincipalType } from "../../../../src/common/types/auth-user.js";
import { signAccessToken } from "../../../../src/common/utils/jwt.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";

const app = express();
app.use(express.json());
app.get(
  "/user-only",
  authenticate,
  authorizePrincipal(PrincipalType.USER),
  (_req, res) => res.status(200).json({ success: true }),
);
app.get(
  "/family-only",
  authenticate,
  authorizePrincipal(PrincipalType.FAMILY),
  (_req, res) => res.status(200).json({ success: true }),
);
app.get(
  "/user-and-donor-only",
  authenticate,
  authorizePrincipal(PrincipalType.USER, PrincipalType.DONOR),
  (_req, res) => res.status(200).json({ success: true }),
);

describe("authorizePrincipal middleware integration", () => {
  it("allows a user principal", async () => {
    const user = await createTestUser({ role: UserRole.ADMIN });
    await request(app)
      .get("/user-only")
      .set("Authorization", `Bearer ${createTestAccessToken(user)}`)
      .expect(200);
  });

  it("allows a family principal", async () => {
    const token = signAccessToken({
      sub: "301",
      principalType: PrincipalType.FAMILY,
    });
    await request(app)
      .get("/family-only")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
  });

  it("forbids a family principal from a user-only route", async () => {
    const token = signAccessToken({
      sub: "302",
      principalType: PrincipalType.FAMILY,
    });
    const response = await request(app)
      .get("/user-only")
      .set("Authorization", `Bearer ${token}`)
      .expect(403);
    expect(response.body).toEqual({ success: false, message: "Forbidden" });
  });

  it("forbids a user principal from a family-only route", async () => {
    const user = await createTestUser({ role: UserRole.ADMIN });
    const response = await request(app)
      .get("/family-only")
      .set("Authorization", `Bearer ${createTestAccessToken(user)}`)
      .expect(403);
    expect(response.body).toEqual({ success: false, message: "Forbidden" });
  });

  it("allows a user from a multiple-principal route", async () => {
    const user = await createTestUser({ role: UserRole.ADMIN });
    await request(app)
      .get("/user-and-donor-only")
      .set("Authorization", `Bearer ${createTestAccessToken(user)}`)
      .expect(200);
  });

  it("forbids a family principal from a multiple-principal route", async () => {
    const token = signAccessToken({
      sub: "303",
      principalType: PrincipalType.FAMILY,
    });
    const response = await request(app)
      .get("/user-and-donor-only")
      .set("Authorization", `Bearer ${token}`)
      .expect(403);
    expect(response.body).toEqual({ success: false, message: "Forbidden" });
  });
});
