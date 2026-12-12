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

type UserAuthRecord = NonNullable<Awaited<ReturnType<typeof authRepository.findByEmail>>>;

const toAuthUser = (user: Pick<UserAuthRecord, "id" | "role" | "branchId" | "mustChangePassword">): AuthUser => ({
  sub: user.id.toString(),
  role: user.role,
  principalType: PrincipalType.USER,
  branchId: user.branchId?.toString() ?? null,
  mustChangePassword: user.mustChangePassword,
});

export const login = async (data: LoginDto) => {
  const user = await authRepository.findByEmail(data.email);
  
  if (!user || !user.isActive || !(await verifyPassword(data.password, user.passwordHash))) {
    // Log failed attempt without a user context to help detect brute-force attacks.
    await recordAudit({
      userId: null,
      principalType: PrincipalType.USER,
      action: AuditAction.LOGIN_FAILED,
      entityType: AuditEntityType.USER,
      entityId: BigInt(0),
      ...(user && { branchId: user.branchId }),
      newValues: {message: `Failed login attempt for user of email ${data.email} at ${new Date()}`},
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
    newValues: {message: `successful login attempt for user of email ${data.email} at ${new Date()}`},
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
  
  if (!user || !user.isActive || user.id.toString() !== tokenUser.sub || tokenUser.principalType !== PrincipalType.USER) {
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
  
  return prisma.$transaction(async (tx) => {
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
    
    return { message: "Password changed successfully" };
  });
};

export const getPasswordChangeStatus = async (id: string) =>
  authRepository.getPasswordChangeStatus(parseId(id));