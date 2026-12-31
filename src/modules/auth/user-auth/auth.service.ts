import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { hashRefreshToken, signAccessToken, signRefreshToken, verifyRefreshToken } from "../../../common/utils/jwt.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import { hashPassword, verifyPassword } from "../../../common/utils/password.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import * as authRepository from "./auth.repository.js";
import type { ChangePasswordDto, LoginDto, RefreshDto } from "./auth.types.js";
import type {
  ForgotPasswordDto,
  ResendVerificationDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from "./auth.types.js";
import {
  VerificationPrincipalType,
  VerificationTokenPurpose,
} from "../../../generated/prisma/enums.js";
import { hashVerificationToken } from "../../../common/utils/verification-token.js";
import * as verificationTokenRepository from "../../../common/verification/verification-token.repository.js";
import { issueVerificationToken } from "../../../common/verification/verification-token.service.js";
import { emailService } from "../../../common/email/email.service.js";

type UserAuthRecord = NonNullable<Awaited<ReturnType<typeof authRepository.findByEmail>>>;

const toAuthUser = (user: Pick<UserAuthRecord, "id" | "role" | "branchId" | "mustChangePassword" | "sessionVersion">): AuthUser => ({
  sub: user.id.toString(),
  role: user.role,
  principalType: PrincipalType.USER,
  branchId: user.branchId?.toString() ?? null,
  mustChangePassword: user.mustChangePassword,
  sessionVersion: user.sessionVersion,
});

export const login = async (data: LoginDto) => {
  const email = data.email.trim().toLowerCase();
  const user = await authRepository.findByEmail(email);
  
  if (!user || !user.isActive || !(await verifyPassword(data.password, user.passwordHash))) {
    // Log failed attempt without a user context to help detect brute-force attacks.
    await recordAudit({
      userId: null,
      principalType: PrincipalType.USER,
      action: AuditAction.LOGIN_FAILED,
      entityType: AuditEntityType.USER,
      entityId: BigInt(0),
      ...(user && { branchId: user.branchId }),
      newValues: {message: `Failed login attempt for user of email ${email} at ${new Date()}`},
    });
    throw new AppError("Invalid email or password", 401);
  }

  const authUser = toAuthUser(user);
  const accessToken = signAccessToken(authUser);
  const refreshToken = signRefreshToken(authUser);
  
  if (!(await authRepository.saveRefreshToken(user.id, hashRefreshToken(refreshToken)))) {
    throw new AppError("Account is deactivated", 403);
  }
  
  const updatedUser = await authRepository.updateLastLoginAt(user.id);
  if (!updatedUser) throw new AppError("Account is deactivated", 403);

  // Log the full updated user object.
  await recordAudit({
    userId: updatedUser.id,
    principalType: PrincipalType.USER,
    action: AuditAction.LOGIN,
    entityType: AuditEntityType.USER,
    entityId: updatedUser.id,
    branchId: updatedUser.branchId,
    newValues: {message: `successful login attempt for user of email ${email} at ${new Date()}`},
  });

  return { accessToken, refreshToken, mustChangePassword: user.mustChangePassword };
};

export const refresh = async (data: RefreshDto) => {
  let tokenUser: AuthUser;
  try {
    tokenUser = verifyRefreshToken(data.refreshToken);
  } catch {
    throw new AppError("Invalid refresh token", 401);
  }

  const tokenHash = hashRefreshToken(data.refreshToken);
  const user = await authRepository.findByRefreshToken(tokenHash);
  
  if (!user || !user.isActive || user.id.toString() !== tokenUser.sub || tokenUser.principalType !== PrincipalType.USER
    || user.sessionVersion !== tokenUser.sessionVersion) {
    throw new AppError("Invalid refresh token", 401);
  }

  const authUser = toAuthUser(user);
  const nextRefreshToken = signRefreshToken(authUser);
  
  if (!(await authRepository.rotateRefreshToken(user.id, tokenHash, hashRefreshToken(nextRefreshToken)))) {
    throw new AppError("Invalid refresh token", 401);
  }

  // Token refreshes are intentionally not audited to prevent database bloat.

  return {
    accessToken: signAccessToken(authUser),
    refreshToken: nextRefreshToken,
    mustChangePassword: user.mustChangePassword,
  };
};

export const logout = async (id: string) => {
  const userId = parseId(id);
  const user = await authRepository.removeRefreshToken(userId);
  
  await recordAudit({
    userId,
    principalType: PrincipalType.USER,
    action: AuditAction.LOGOUT,
    entityType: AuditEntityType.USER,
    entityId: userId,
    branchId: user.branchId,
    oldValues: { sessionActive: true },
    newValues: { sessionActive: false },
  });
  
  return { message: "Logged out successfully" };
};

export const changePassword = async (id: string, data: ChangePasswordDto) => {
  const user = await authRepository.findByIdWithPassword(parseId(id));
  if (!user) throw new AppError("User not found", 404);
  if (!(await verifyPassword(data.currentPassword, user.passwordHash))) {
    throw new AppError("Current password is incorrect", 400);
  }

  const passwordHash = await hashPassword(data.newPassword);
  
  let changedEmail: string | null = null;
  await prisma.$transaction(async (tx) => {
    const updatedUser = await authRepository.updatePassword(user.id, passwordHash, tx);
    
    await recordAudit({
      userId: user.id,
      principalType: PrincipalType.USER,
      action: AuditAction.CHANGE_PASSWORD,
      entityType: AuditEntityType.USER,
      entityId: user.id,
      branchId: updatedUser.branchId,
      oldValues: user,
      newValues:  ` User of Id ${user.id} has chnaged his password successfully`
    }, tx);
    changedEmail = updatedUser.email;
  });
  if (changedEmail) await emailService.sendPasswordChangedEmail(changedEmail);
  return { message: "Password changed successfully" };
};

const genericForgotPasswordMessage =
  "If an account exists for this email, a password reset link has been sent";

export const forgotPassword = async (data: ForgotPasswordDto) => {
  const email = data.email.trim().toLowerCase();
  const user = await authRepository.findByEmail(email);

  if (!user || !user.isActive || !user.emailVerifiedAt) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return { message: genericForgotPasswordMessage };
  }

  let rawToken: string | null = null;
  await prisma.$transaction(async (tx) => {
    rawToken = await issueVerificationToken(
      VerificationPrincipalType.USER,
      VerificationTokenPurpose.PASSWORD_RESET,
      email,
      user.id,
      tx,
    );
  });
  if (rawToken) await emailService.sendPasswordResetEmail(email, rawToken);

  return { message: genericForgotPasswordMessage };
};

const invalidResetMessage = "Invalid or expired password reset token";

export const resetPassword = async (data: ResetPasswordDto) => {
  const passwordHash = await hashPassword(data.password);
  let changedEmail: string | null = null;

  await prisma.$transaction(async (tx) => {
    const token = await verificationTokenRepository.consume(
      hashVerificationToken(data.token),
      VerificationPrincipalType.USER,
      VerificationTokenPurpose.PASSWORD_RESET,
      tx,
    );
    if (!token || !token.userId) throw new AppError(invalidResetMessage, 400);

    const user = await tx.user.findUnique({
      where: { id: token.userId },
      select: { id: true, email: true, branchId: true, isActive: true },
    });
    if (!user || !user.isActive || user.email !== token.email) {
      throw new AppError(invalidResetMessage, 400);
    }

    const updatedUser = await authRepository.updatePassword(user.id, passwordHash, tx);
    await verificationTokenRepository.invalidateUnused(
      VerificationPrincipalType.USER,
      VerificationTokenPurpose.PASSWORD_RESET,
      user.id,
      tx,
    );
    await recordAudit({
      userId: user.id,
      principalType: PrincipalType.USER,
      action: AuditAction.CHANGE_PASSWORD,
      entityType: AuditEntityType.USER,
      entityId: user.id,
      branchId: updatedUser.branchId ?? user.branchId,
      newValues: { passwordChanged: true, mustChangePassword: false },
    }, tx);

    changedEmail = user.email;
  });
  if (changedEmail) await emailService.sendPasswordChangedEmail(changedEmail);

  return { message: "Password reset successfully" };
};

const genericVerificationMessage =
  "If an account exists for this email, a verification link has been sent";

export const verifyEmail = async (data: VerifyEmailDto) => {
  await prisma.$transaction(async (tx) => {
    const token = await verificationTokenRepository.consume(
      hashVerificationToken(data.token),
      VerificationPrincipalType.USER,
      VerificationTokenPurpose.EMAIL_VERIFICATION,
      tx,
    );
    if (!token || !token.userId) throw new AppError("Invalid or expired verification token", 400);

    const user = await tx.user.findUnique({
      where: { id: token.userId },
      select: { id: true, email: true, branchId: true },
    });
    if (!user || user.email !== token.email) {
      throw new AppError("Invalid or expired verification token", 400);
    }

    await tx.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date() },
    });
    await verificationTokenRepository.invalidateUnused(
      VerificationPrincipalType.USER,
      VerificationTokenPurpose.EMAIL_VERIFICATION,
      user.id,
      tx,
    );
    await recordAudit({
      userId: user.id,
      principalType: PrincipalType.USER,
      action: AuditAction.VERIFY,
      entityType: AuditEntityType.USER,
      entityId: user.id,
      branchId: user.branchId,
      newValues: { emailVerified: true },
    }, tx);
  });

  return { message: "Email verified successfully" };
};

export const resendVerification = async (data: ResendVerificationDto) => {
  const email = data.email.trim().toLowerCase();
  const user = await authRepository.findByEmail(email);

  if (!user || !user.isActive || user.emailVerifiedAt) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return { message: genericVerificationMessage };
  }

  let rawToken: string | null = null;
  await prisma.$transaction(async (tx) => {
    rawToken = await issueVerificationToken(
      VerificationPrincipalType.USER,
      VerificationTokenPurpose.EMAIL_VERIFICATION,
      email,
      user.id,
      tx,
    );
  });
  if (rawToken) await emailService.sendEmailVerificationEmail(email, rawToken);

  return { message: genericVerificationMessage };
};

export const getPasswordChangeStatus = async (id: string) =>
  authRepository.getPasswordChangeStatus(parseId(id));