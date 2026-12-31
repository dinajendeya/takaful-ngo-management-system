import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { authenticate } from "../../../../src/common/middlewares/authenticate.middleware.js";
import { PrincipalType } from "../../../../src/common/types/auth-user.js";
import { signAccessToken, verifyAccessToken } from "../../../../src/common/utils/jwt.js";
import jwt from "jsonwebtoken";

const app = express();
app.use(express.json());
app.get("/protected", authenticate, (req, res) => {
  res.status(200).json({ success: true, user: req.user });
});

describe("authenticate middleware integration", () => {
  it("accepts a valid bearer token and populates req.user", async () => {
    const token = signAccessToken({
      sub: "101",
      principalType: PrincipalType.FAMILY,
    });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      user: {
        sub: "101",
        principalType: PrincipalType.FAMILY,
        iat: expect.any(Number),
        exp: expect.any(Number),
        aud: "access",
      },
    });
  });

  it("returns 401 when no token is provided", async () => {
    const response = await request(app).get("/protected").expect(401);

    expect(response.body).toEqual({ success: false, message: "Unauthorized" });
  });

  it("returns 401 for a malformed token", async () => {
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Bearer fake-token")
      .expect(401);

    expect(response.body).toEqual({ success: false, message: "Invalid token" });
  });

  it.each([PrincipalType.USER, PrincipalType.DONOR])(
    "rejects legacy %s tokens without a numeric session version",
    (principalType) => {
      const token = jwt.sign(
        { sub: "101", principalType },
        process.env.JWT_SECRET!,
        { algorithm: "HS256", audience: "access", expiresIn: "1m" },
      );

      expect(() => verifyAccessToken(token)).toThrow("Invalid token payload");
    },
  );

  it("rejects non-numeric USER session versions", () => {
    const token = jwt.sign(
      { sub: "101", principalType: PrincipalType.USER, sessionVersion: "0" },
      process.env.JWT_SECRET!,
      { algorithm: "HS256", audience: "access", expiresIn: "1m" },
    );

    expect(() => verifyAccessToken(token)).toThrow("Invalid token payload");
  });

  it("validates numeric USER session versions", () => {
    const token = jwt.sign(
      { sub: "101", principalType: PrincipalType.USER, sessionVersion: 3 },
      process.env.JWT_SECRET!,
      { algorithm: "HS256", audience: "access", expiresIn: "1m" },
    );

    expect(verifyAccessToken(token)).toMatchObject({
      sub: "101",
      principalType: PrincipalType.USER,
      sessionVersion: 3,
    });
  });
});
