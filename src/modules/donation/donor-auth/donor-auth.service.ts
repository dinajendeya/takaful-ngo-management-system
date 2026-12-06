import * as donorAuthRepository from "./donor-auth.repository.js";
import { hashRefreshToken, signAccessToken, signRefreshToken, verifyRefreshToken } from "../../../common/utils/jwt.js";
import { hashPassword, verifyPassword } from "../../../common/utils/password.js";
import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { parseId } from "../../../common/utils/parseId.js";
import type { DonorLoginDto, DonorRegisterDto } from "./donor-auth.type.js";
import { prisma } from "../../../lib/prisma.js";
import * as donorAccountRepository from "../donor-accounts/donor-account.repository.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";

const authUser = (id: bigint): AuthUser => ({ sub: id.toString(), principalType: PrincipalType.DONOR });

export const register = async (data: DonorRegisterDto) => {
  const { currency, password, ...donorData } = data;
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    const existing = await donorAuthRepository.findByEmail(data.email, tx);
    if (existing) throw new Error("Email already registered");

    const donor = await donorAuthRepository.create({ ...donorData, passwordHash }, tx);
    const account = currency
      ? await donorAccountRepository.createAccount(donor.id, currency, tx)
      : undefined;

    const user = authUser(donor.id);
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

    return { accessToken, refreshToken };
  });
};

export const login = async (data: DonorLoginDto) => {
  const donor = await donorAuthRepository.findByEmail(data.email);
  if (!donor || !(await verifyPassword(data.password, donor.passwordHash))) {
    await recordAudit({
      userId: null,
      principalType: PrincipalType.DONOR,
      action: AuditAction.LOGIN_FAILED,
      entityType: AuditEntityType.DONOR,
      entityId: BigInt(0),
      newValues: { message: `Failed login attempt for ${data.email}` },
    });
    throw new Error("Invalid email or password");
  }

  const user = authUser(donor.id);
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
  catch { throw new Error("Invalid refresh token"); }

  if (tokenUser.principalType !== PrincipalType.DONOR) throw new Error("Invalid refresh token");

  const currentHash = hashRefreshToken(token);
  const donor = await donorAuthRepository.findByRefreshToken(currentHash);
  if (!donor || donor.id !== parseId(tokenUser.sub)) throw new Error("Invalid refresh token");

  const nextToken = signRefreshToken(authUser(donor.id));
  const rotated = await donorAuthRepository.rotateRefreshToken(donor.id, currentHash, hashRefreshToken(nextToken));
  if (rotated.count !== 1) throw new Error("Invalid refresh token");

  return { accessToken: signAccessToken(authUser(donor.id)), refreshToken: nextToken };
};

export const logout = async (id: string) => {
  const donorId = parseId(id);
  await donorAuthRepository.updateAuth(donorId, { refreshToken: null });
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

export const me = async (id: string) => {
  const donor = await donorAuthRepository.findById(parseId(id));
  if (!donor) throw new Error("Donor not found");

  const { passwordHash: _passwordHash, refreshToken: _refreshToken, ...safeDonor } = donor;
  return safeDonor;
};

export const changePassword = async (id: string, currentPassword: string, newPassword: string) => {
  const donor = await donorAuthRepository.findById(parseId(id));
  if (!donor) throw new Error("Donor not found");
  if (!(await verifyPassword(currentPassword, donor.passwordHash))) throw new Error("Current password is incorrect");

  const oldDonor = await donorAuthRepository.findById(donor.id);
  if (!oldDonor) throw new Error("Donor not found");
  await prisma.$transaction(async (tx) => {
    await donorAuthRepository.updateAuth( donor.id, 
      { passwordHash: await hashPassword(newPassword) },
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
  return { message: "Password changed successfully" };
};