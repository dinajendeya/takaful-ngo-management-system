import * as donorAuthRepository from "./donor-auth.repository.js";
import { hashRefreshToken, signAccessToken, signRefreshToken, verifyRefreshToken } from "../../../common/utils/jwt.js";
import { hashPassword, verifyPassword } from "../../../common/utils/password.js";
import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import type { DonorLoginDto, DonorRegisterDto } from "./donor-auth.type.js";
import { prisma } from "../../../lib/prisma.js";
import * as donorAccountRepository from "../donor-accounts/donor-account.repository.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import {
  VerificationPrincipalType,
  VerificationTokenPurpose,
} from "../../../generated/prisma/enums.js";
import { hashVerificationToken } from "../../../common/utils/verification-token.js";
import * as verificationTokenRepository from "../../../common/verification/verification-token.repository.js";
import { issueVerificationToken } from "../../../common/verification/verification-token.service.js";
import { emailService } from "../../../common/email/email.service.js";
import type {
  DonorForgotPasswordDto,
  DonorResetPasswordDto,
  DonorResendVerificationDto,
  DonorVerifyEmailDto,
} from "./donor-auth.type.js";

const authUser = (id: bigint, sessionVersion: number): AuthUser => ({
  sub: id.toString(),
  principalType: PrincipalType.DONOR,
  sessionVersion,
});

export const register = async (data: DonorRegisterDto) => {
  const normalizedEmail = data.email.trim().toLowerCase();
  const { currency, password, ...donorData } = data;
  const passwordHash = await hashPassword(password);
  let rawVerificationToken: string | null = null;
  const result = await prisma.$transaction(async (tx) => {
    const existing = await donorAuthRepository.findByEmail(normalizedEmail, tx);
    if (existing) throw new AppError("Email already registered", 409);

    const donor = await donorAuthRepository.create({ ...donorData, email: normalizedEmail, passwordHash }, tx);
    const account = currency
      ? await donorAccountRepository.createAccount(donor.id, currency, tx)
      : undefined;

    const user = authUser(donor.id, donor.sessionVersion);
    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    await donorAuthRepository.updateAuth(donor.id, { refreshToken: hashRefreshToken(refreshToken) }, tx);
    await recordAudit({
      userId: donor.id,
      principalType: PrincipalType.DONOR,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.DONOR,
      entityId: donor.id,
      newValues: donor,
    }, tx);
    if (account) {
      await recordAudit({
        userId: donor.id,
        principalType: PrincipalType.DONOR,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.DONOR_ACCOUNT,
        entityId: account.id,
        newValues: account,
      }, tx);
    }
    rawVerificationToken = await issueVerificationToken(
      VerificationPrincipalType.DONOR,
      VerificationTokenPurpose.EMAIL_VERIFICATION,
      donor.email,
      donor.id,
      tx,
    );

    return { accessToken, refreshToken };
  });
  if (rawVerificationToken) {
    await emailService.sendEmailVerificationEmail(normalizedEmail, rawVerificationToken);
  }
  return result;
};

export const login = async (data: DonorLoginDto) => {
  const email = data.email.trim().toLowerCase();
  const donor = await donorAuthRepository.findByEmail(email);
  if (!donor || !(await verifyPassword(data.password, donor.passwordHash))) {
    await recordAudit({
      userId: null,
      principalType: PrincipalType.DONOR,
      action: AuditAction.LOGIN_FAILED,
      entityType: AuditEntityType.DONOR,
      entityId: BigInt(0),
      newValues: { message: `Failed login attempt for ${email}` },
    });
    throw new AppError("Invalid email or password", 401);
  }

  const user = authUser(donor.id, donor.sessionVersion);
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await donorAuthRepository.updateAuth(donor.id, { refreshToken: hashRefreshToken(refreshToken) });
  await recordAudit({
    userId: donor.id,
    principalType: PrincipalType.DONOR,
    action: AuditAction.LOGIN,
    entityType: AuditEntityType.DONOR,
    entityId: donor.id,
    newValues: {message: `successful login for donor of email ${donor.id}`},
  });

  return { accessToken, refreshToken };
};

export const refresh = async (token: string) => {
  let tokenUser: AuthUser;
  try { tokenUser = verifyRefreshToken(token); } 
  catch { throw new AppError("Invalid refresh token", 401); }

  if (tokenUser.principalType !== PrincipalType.DONOR) throw new AppError("Invalid refresh token", 401);

  const currentHash = hashRefreshToken(token);
  const donor = await donorAuthRepository.findByRefreshToken(currentHash);
  if (!donor || donor.id !== parseId(tokenUser.sub)) throw new AppError("Invalid refresh token", 401);

  if (donor.sessionVersion !== tokenUser.sessionVersion) throw new AppError("Invalid refresh token", 401);
  const nextToken = signRefreshToken(authUser(donor.id, donor.sessionVersion));
  const rotated = await donorAuthRepository.rotateRefreshToken(donor.id, currentHash, hashRefreshToken(nextToken));
  if (rotated.count !== 1) throw new AppError("Invalid refresh token", 401);

  return {
    accessToken: signAccessToken(authUser(donor.id, donor.sessionVersion)),
    refreshToken: nextToken,
  };
};

export const logout = async (id: string) => {
  const donorId = parseId(id);
  await donorAuthRepository.updateAuth(donorId, {
    refreshToken: null,
    sessionVersion: { increment: 1 },
  });
  const loggedOut = { message: "Logged out successfully" };
  await recordAudit({
    userId: donorId,
    principalType: PrincipalType.DONOR,
    action: AuditAction.LOGOUT,
    entityType: AuditEntityType.DONOR,
    entityId: donorId,
    newValues: loggedOut
  });
  return loggedOut;
};

export const changePassword = async (id: string, currentPassword: string, newPassword: string) => {
  const donor = await donorAuthRepository.findById(parseId(id));
  if (!donor) throw new AppError("Donor not found", 404);
  if (!(await verifyPassword(currentPassword, donor.passwordHash))) {
    throw new AppError("Current password is incorrect", 400);
  }

  const oldDonor = await donorAuthRepository.findById(donor.id);
  if (!oldDonor) throw new AppError("Donor not found", 404);
  await prisma.$transaction(async (tx) => {
    await donorAuthRepository.updateAuth( donor.id, 
      {
        passwordHash: await hashPassword(newPassword),
        refreshToken: null,
        sessionVersion: { increment: 1 },
      },
      tx,
    );
    await recordAudit({
      userId: donor.id,
      principalType: PrincipalType.DONOR,
      action: AuditAction.CHANGE_PASSWORD,
      entityType: AuditEntityType.DONOR,
      entityId: donor.id,
      newValues: { message: `Password changed successfully for donor ${id}` },
    }, tx);
  });
  await emailService.sendPasswordChangedEmail(donor.email);
  return { message: "Password changed successfully" };
};

const genericForgotPasswordMessage =
  "If an account exists for this email, a password reset link has been sent";
const genericVerificationMessage =
  "If an account exists for this email, a verification link has been sent";

export const forgotPassword = async (data: DonorForgotPasswordDto) => {
  const email = data.email.trim().toLowerCase();
  const donor = await donorAuthRepository.findByEmail(email);

  if (!donor || !donor.emailVerifiedAt) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return { message: genericForgotPasswordMessage };
  }

  let rawToken: string | null = null;
  await prisma.$transaction(async (tx) => {
    rawToken = await issueVerificationToken(
      VerificationPrincipalType.DONOR,
      VerificationTokenPurpose.PASSWORD_RESET,
      email,
      donor.id,
      tx,
    );
  });
  if (rawToken) await emailService.sendPasswordResetEmail(email, rawToken);
  return { message: genericForgotPasswordMessage };
};

export const resetPassword = async (data: DonorResetPasswordDto) => {
  const passwordHash = await hashPassword(data.password);
  let changedEmail: string | null = null;

  await prisma.$transaction(async (tx) => {
    const token = await verificationTokenRepository.consume(
      hashVerificationToken(data.token),
      VerificationPrincipalType.DONOR,
      VerificationTokenPurpose.PASSWORD_RESET,
      tx,
    );
    if (!token || !token.donorId) {
      throw new AppError("Invalid or expired password reset token", 400);
    }

    const donor = await tx.donor.findUnique({
      where: { id: token.donorId },
      select: { id: true, email: true },
    });
    if (!donor || donor.email !== token.email) {
      throw new AppError("Invalid or expired password reset token", 400);
    }

    await donorAuthRepository.updateAuth(donor.id, {
      passwordHash,
      refreshToken: null,
      sessionVersion: { increment: 1 },
    }, tx);
    await verificationTokenRepository.invalidateUnused(
      VerificationPrincipalType.DONOR,
      VerificationTokenPurpose.PASSWORD_RESET,
      donor.id,
      tx,
    );
    await recordAudit({
      userId: donor.id,
      principalType: PrincipalType.DONOR,
      action: AuditAction.CHANGE_PASSWORD,
      entityType: AuditEntityType.DONOR,
      entityId: donor.id,
      newValues: { passwordChanged: true },
    }, tx);
    changedEmail = donor.email;
  });

  if (changedEmail) await emailService.sendPasswordChangedEmail(changedEmail);
  return { message: "Password reset successfully" };
};

export const verifyEmail = async (data: DonorVerifyEmailDto) => {
  await prisma.$transaction(async (tx) => {
    const token = await verificationTokenRepository.consume(
      hashVerificationToken(data.token),
      VerificationPrincipalType.DONOR,
      VerificationTokenPurpose.EMAIL_VERIFICATION,
      tx,
    );
    if (!token || !token.donorId) {
      throw new AppError("Invalid or expired verification token", 400);
    }

    const donor = await tx.donor.findUnique({
      where: { id: token.donorId },
      select: { id: true, email: true },
    });
    if (!donor || donor.email !== token.email) {
      throw new AppError("Invalid or expired verification token", 400);
    }

    await tx.donor.update({
      where: { id: donor.id },
      data: { emailVerifiedAt: new Date() },
    });
    await verificationTokenRepository.invalidateUnused(
      VerificationPrincipalType.DONOR,
      VerificationTokenPurpose.EMAIL_VERIFICATION,
      donor.id,
      tx,
    );
    await recordAudit({
      userId: donor.id,
      principalType: PrincipalType.DONOR,
      action: AuditAction.VERIFY,
      entityType: AuditEntityType.DONOR,
      entityId: donor.id,
      newValues: { emailVerified: true },
    }, tx);
  });

  return { message: "Email verified successfully" };
};

export const resendVerification = async (data: DonorResendVerificationDto) => {
  const email = data.email.trim().toLowerCase();
  const donor = await donorAuthRepository.findByEmail(email);

  if (!donor || donor.emailVerifiedAt) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return { message: genericVerificationMessage };
  }

  let rawToken: string | null = null;
  await prisma.$transaction(async (tx) => {
    rawToken = await issueVerificationToken(
      VerificationPrincipalType.DONOR,
      VerificationTokenPurpose.EMAIL_VERIFICATION,
      email,
      donor.id,
      tx,
    );
  });
  if (rawToken) await emailService.sendEmailVerificationEmail(email, rawToken);
  return { message: genericVerificationMessage };
};