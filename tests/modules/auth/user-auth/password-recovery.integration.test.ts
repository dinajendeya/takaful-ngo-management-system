import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  VerificationPrincipalType,
  VerificationTokenPurpose,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { hashPassword, verifyPassword } from "../../../../src/common/utils/password.js";
import { issueVerificationToken } from "../../../../src/common/verification/verification-token.service.js";
import { hashVerificationToken } from "../../../../src/common/utils/verification-token.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";

const genericForgot = "If an account exists for this email, a password reset link has been sent";

describe("USER password recovery and email verification", () => {
  it("returns the generic response for existing and nonexistent emails", async () => {
    await createTestUser({
      email: "recovery-user@test.com",
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword("Oldpass1!"),
    });

    await request(app)
      .post("/api/users/forgot-password")
      .send({ email: "recovery-user@test.com" })
      .expect(200)
      .expect(({ body }) => expect(body).toEqual({
        success: true,
        data: { message: genericForgot },
      }));

    await request(app)
      .post("/api/users/forgot-password")
      .send({ email: "missing-user@test.com" })
      .expect(200)
      .expect(({ body }) => expect(body).toEqual({
        success: true,
        data: { message: genericForgot },
      }));
  });

  it("resets an active verified user password once and revokes refresh and access sessions", async () => {
    const user = await createTestUser({
      email: "reset-user@test.com",
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword("Oldpass1!"),
      refreshToken: "old-refresh-hash",
    });

    let rawToken = "";
    await prisma.$transaction(async (tx) => {
      rawToken = await issueVerificationToken(
        VerificationPrincipalType.USER,
        VerificationTokenPurpose.PASSWORD_RESET,
        user.email,
        user.id,
        tx,
      );
    });

    const oldAccessToken = createTestAccessToken(user);
    await request(app)
      .post("/api/users/reset-password")
      .send({ token: rawToken, password: "Newpass2!" })
      .expect(200);

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.refreshToken).toBeNull();
    expect(updated.sessionVersion).toBe(user.sessionVersion + 1);
    expect(updated.mustChangePassword).toBe(false);
    expect(await verifyPassword("Newpass2!", updated.passwordHash)).toBe(true);

    await request(app)
      .post("/api/users/reset-password")
      .send({ token: rawToken, password: "Another3!" })
      .expect(400);

    await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${oldAccessToken}`)
      .expect(401);
  });

  it("rejects expired and cross-purpose tokens", async () => {
    const user = await createTestUser({
      email: "token-user@test.com",
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword("Oldpass1!"),
    });
    const expiredHash = hashVerificationToken("b".repeat(64));
    await prisma.verificationToken.create({
      data: {
        principalType: VerificationPrincipalType.USER,
        userId: user.id,
        email: user.email,
        tokenHash: expiredHash,
        purpose: VerificationTokenPurpose.PASSWORD_RESET,
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    await request(app)
      .post("/api/users/reset-password")
      .send({ token: "b".repeat(64), password: "Newpass2!" })
      .expect(400);

    await prisma.verificationToken.create({
      data: {
        principalType: VerificationPrincipalType.USER,
        userId: user.id,
        email: user.email,
        tokenHash: hashVerificationToken("c".repeat(64)),
        purpose: VerificationTokenPurpose.EMAIL_VERIFICATION,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await request(app)
      .post("/api/users/reset-password")
      .send({ token: "c".repeat(64), password: "Newpass2!" })
      .expect(400);
  });

  it("allows only one concurrent reset request to succeed", async () => {
    const user = await createTestUser({
      email: "concurrent-user@test.com",
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword("Oldpass1!"),
    });
    let rawToken = "";
    await prisma.$transaction(async (tx) => {
      rawToken = await issueVerificationToken(
        VerificationPrincipalType.USER,
        VerificationTokenPurpose.PASSWORD_RESET,
        user.email,
        user.id,
        tx,
      );
    });

    const results = await Promise.all([
      request(app).post("/api/users/reset-password").send({ token: rawToken, password: "Winner2!" }),
      request(app).post("/api/users/reset-password").send({ token: rawToken, password: "Loser3!" }),
    ]);

    expect(results.filter((response) => response.status === 200)).toHaveLength(1);
    expect(results.filter((response) => response.status === 400)).toHaveLength(1);
  });

  it("verifies the exact email and rejects reuse", async () => {
    const user = await createTestUser({
      email: "verify-user@test.com",
      emailVerifiedAt: null,
    });
    let rawToken = "";
    await prisma.$transaction(async (tx) => {
      rawToken = await issueVerificationToken(
        VerificationPrincipalType.USER,
        VerificationTokenPurpose.EMAIL_VERIFICATION,
        user.email,
        user.id,
        tx,
      );
    });

    await request(app)
      .post("/api/users/verify-email")
      .send({ token: rawToken })
      .expect(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerifiedAt)
      .toBeInstanceOf(Date);

    await request(app)
      .post("/api/users/verify-email")
      .send({ token: rawToken })
      .expect(400);
  });

  it("does not send recovery for inactive or unverified accounts", async () => {
    await createTestUser({
      email: "inactive-user@test.com",
      isActive: false,
      emailVerifiedAt: new Date(),
    });
    await createTestUser({
      email: "unverified-user@test.com",
      emailVerifiedAt: null,
    });

    await request(app)
      .post("/api/users/forgot-password")
      .send({ email: "inactive-user@test.com" })
      .expect(200);
    await request(app)
      .post("/api/users/forgot-password")
      .send({ email: "unverified-user@test.com" })
      .expect(200);
  });
});
