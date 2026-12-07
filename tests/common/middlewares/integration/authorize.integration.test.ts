import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { authenticate } from "../../../../src/common/middlewares/authenticate.middleware.js";
import { authorize } from "../../../../src/common/middlewares/authorize.middleware.js";
import { PrincipalType } from "../../../../src/common/types/auth-user.js";
import { signAccessToken } from "../../../../src/common/utils/jwt.js";
import { UserRole } from "../../../../src/generated/prisma/enums.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const app = express();
app.use(express.json());
app.get(
  "/admin-only",
  authenticate,
  authorize(UserRole.ADMIN),
  (_req, res) => res.status(200).json({ success: true }),
);
app.get(
  "/fin-mgr-and-admin",
  authenticate,
  authorize(UserRole.ADMIN, UserRole.FINANCE_MANAGER),
  (_req, res) => res.status(200).json({ success: true }),
);

describe("authorize middleware integration", () => {
  it("allows an admin through the admin-only route", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });

    await request(app)
      .get("/admin-only")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(200);
  });

  it("allows an admin or finance manager through the multiple-role route", async () => {
    const financeManager = await createTestUser({ role: UserRole.FINANCE_MANAGER });

    await request(app)
      .get("/fin-mgr-and-admin")
      .set("Authorization", `Bearer ${createTestAccessToken(financeManager)}`)
      .expect(200);
  });

  it("forbids a distributor", async () => {
    const distributor = await createTestUser({ role: UserRole.DISTRIBUTOR });
    const response = await request(app)
      .get("/admin-only")
      .set("Authorization", `Bearer ${createTestAccessToken(distributor)}`)
      .expect(403);

    expect(response.body).toEqual({ success: false, message: "Forbidden" });
  });

  it("forbids a family principal on the admin-only route", async () => {
    const token = signAccessToken({
      sub: "201",
      principalType: PrincipalType.FAMILY,
    });
    const response = await request(app)
      .get("/admin-only")
      .set("Authorization", `Bearer ${token}`)
      .expect(403);

    expect(response.body).toEqual({ success: false, message: "Forbidden" });
  });
});
