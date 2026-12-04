import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { hashRefreshToken, signAccessToken, signRefreshToken, verifyRefreshToken } from "../../../common/utils/jwt.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { parseId } from "../../../common/utils/parseId.js";
import { hashPassword, verifyPassword } from "../../../common/utils/password.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import * as familyAuthRepository from "./family-auth.repository.js";
import type { FamilyLoginDto } from "./family-auth.types.js";

const authUser = (id: bigint): AuthUser => ({ sub: id.toString(), principalType: PrincipalType.FAMILY });

export const login = async (data: FamilyLoginDto) => {
  const family = await familyAuthRepository.findFamilyByPublicId(data.publicId);
  try {
    if (!family || !(await verifyPassword(data.password, family.passwordHash))) {
      throw new Error("Invalid family ID or password");
    }
  } catch (error) {
    await recordAudit({
      userId: null,
      principalType: PrincipalType.FAMILY,
      action: AuditAction.LOGIN_FAILED,
      entityType: AuditEntityType.FAMILY,
      entityId: null,
      newValues: {message: `Failed login attempt for family ID ${family?.publicId} at ${new Date()}`},
    });
    throw error;
  }
  const user = authUser(family.id);
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await familyAuthRepository.updateFamilyAuth(family.id, { refreshToken: hashRefreshToken(refreshToken) });
  await recordAudit({
    userId: family.id,
    principalType: PrincipalType.FAMILY,
    action: AuditAction.LOGIN,
    entityType: AuditEntityType.FAMILY,
    entityId: parseId(family.id.toString()),
    newValues: {message: `successful login attempt for family ID ${family?.publicId} at ${new Date()}`},
  });
  return { accessToken, refreshToken, mustChangePassword: family.mustChangePassword };
};

export const refresh = async (token: string) => {
  let tokenUser: AuthUser;
  try { tokenUser = verifyRefreshToken(token); } 
    catch { throw new Error("Invalid refresh token"); }
  if (tokenUser.principalType !== PrincipalType.FAMILY) throw new Error("Invalid refresh token");
  const currentHash = hashRefreshToken(token);
  const family = await familyAuthRepository.findFamilyByRefreshToken(currentHash);
  if (!family || family.id !== parseId(tokenUser.sub)) throw new Error("Invalid refresh token");
  const nextToken = signRefreshToken(authUser(family.id));
  if (!(await familyAuthRepository.rotateFamilyRefreshToken(family.id, currentHash, hashRefreshToken(nextToken)))) throw new Error("Invalid refresh token");
  return { accessToken: signAccessToken(authUser(family.id)), refreshToken: nextToken };
};

export const logout = async (id: string) => {
  const familyId = parseId(id);
  await familyAuthRepository.updateFamilyAuth(familyId, { refreshToken: null });
  await recordAudit({
    userId: familyId,
    principalType: PrincipalType.FAMILY,
    action: AuditAction.LOGOUT,
    entityType: AuditEntityType.FAMILY,
    entityId: parseId(id),
  });
  return { message: "Logged out successfully" };
};

export const me = async (id: string) => {
  const family = await familyAuthRepository.findFamilyById(parseId(id));
  if (!family) throw new Error("Family not found");
  return family;
};

export const changePassword = async (id: string, currentPassword: string, newPassword: string) => {
  const family = await familyAuthRepository.findFamilyByIdForAuth(parseId(id));
  if (!family) throw new Error("Family not found");
  if (!(await verifyPassword(currentPassword, family.passwordHash))) throw new Error("Current password is incorrect");
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await familyAuthRepository.updateFamilyAuth(family.id, {
      passwordHash,
      mustChangePassword: false,
    }, tx);
    await recordAudit({
      userId: family.id,
      principalType: PrincipalType.FAMILY,
      action: AuditAction.CHANGE_PASSWORD,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(family.id.toString()),
    }, tx);
  });
  return { message: "Password changed successfully" };
};

export const getPasswordChangeStatus = async (id: string) =>
  familyAuthRepository.findFamilyPasswordStatus(parseId(id));
