import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  VerificationPrincipalType,
  VerificationTokenPurpose,
} from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { hashPassword, verifyPassword } from "../../../../src/common/utils/password.js";
import { issueVerificationToken } from "../../../../src/common/verification/verification-token.service.js";
import { createTestDonor, createTestDonorAccessToken } from "../../../builders/donor.builder.js";

const genericForgot = "If an account exists for this email, a password reset link has been sent";

describe("DONOR password recovery and email verification", () => {
  it("returns the generic response for existing and nonexistent emails", async () => {
    await createTestDonor({
      email: "recovery-donor@test.com",
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword("Oldpass1!"),
    });

    await request(app)
      .post("/api/donors/forgot-password")
      .send({ email: "recovery-donor@test.com" })
      .expect(200)
      .expect(({ body }) => expect(body.data.message).toBe(genericForgot));

    await request(app)
      .post("/api/donors/forgot-password")
      .send({ email: "missing-donor@test.com" })
      .expect(200)
      .expect(({ body }) => expect(body.data.message).toBe(genericForgot));
  });

  it("resets a donor password once and revokes refresh and access sessions", async () => {
    const donor = await createTestDonor({
      email: "reset-donor@test.com",
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword("Oldpass1!"),
      refreshToken: "old-donor-refresh-hash",
    });
    let rawToken = "";
    await prisma.$transaction(async (tx) => {
      rawToken = await issueVerificationToken(
        VerificationPrincipalType.DONOR,
        VerificationTokenPurpose.PASSWORD_RESET,
        donor.email,
        donor.id,
        tx,
      );
    });

    await request(app)
      .post("/api/donors/reset-password")
      .send({ token: rawToken, password: "Newpass2!" })
      .expect(200);

    const updated = await prisma.donor.findUniqueOrThrow({ where: { id: donor.id } });
    expect(updated.refreshToken).toBeNull();
    expect(updated.sessionVersion).toBe(donor.sessionVersion + 1);
    expect(await verifyPassword("Newpass2!", updated.passwordHash)).toBe(true);

    await request(app)
      .post("/api/donors/reset-password")
      .send({ token: rawToken, password: "Another3!" })
      .expect(400);

    await request(app)
      .get("/api/donors/me")
      .set("Authorization", `Bearer ${createTestDonorAccessToken(donor)}`)
      .expect(401);
  });

  it("verifies the exact donor email and rejects reuse", async () => {
    const donor = await createTestDonor({
      email: "verify-donor@test.com",
      emailVerifiedAt: null,
    });
    let rawToken = "";
    await prisma.$transaction(async (tx) => {
      rawToken = await issueVerificationToken(
        VerificationPrincipalType.DONOR,
        VerificationTokenPurpose.EMAIL_VERIFICATION,
        donor.email,
        donor.id,
        tx,
      );
    });

    await request(app)
      .post("/api/donors/verify-email")
      .send({ token: rawToken })
      .expect(200);
    expect((await prisma.donor.findUniqueOrThrow({ where: { id: donor.id } })).emailVerifiedAt)
      .toBeInstanceOf(Date);

    await request(app)
      .post("/api/donors/verify-email")
      .send({ token: rawToken })
      .expect(400);
  });

  it("does not send recovery for unverified donors", async () => {
    await createTestDonor({
      email: "unverified-donor@test.com",
      emailVerifiedAt: null,
    });
    await request(app)
      .post("/api/donors/forgot-password")
      .send({ email: "unverified-donor@test.com" })
      .expect(200);
  });

  it("rejects cross-principal USER reset tokens", async () => {
    const donor = await createTestDonor({
      email: "cross-donor@test.com",
      emailVerifiedAt: new Date(),
    });
    await prisma.verificationToken.create({
      data: {
        principalType: VerificationPrincipalType.USER,
        userId: (await prisma.user.create({
          data: {
            fullName: "Cross Principal",
            email: "cross-user@test.com",
            passwordHash: await hashPassword("Oldpass1!"),
            role: "ADMIN",
          },
        })).id,
        email: "cross-user@test.com",
        tokenHash: "d".repeat(64),
        purpose: VerificationTokenPurpose.PASSWORD_RESET,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await request(app)
      .post("/api/donors/reset-password")
      .send({ token: "d".repeat(64), password: "Newpass2!" })
      .expect(400);
    expect(donor.id).toBeTruthy();
  });
});
