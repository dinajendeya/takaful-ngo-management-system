import { randomBytes } from "node:crypto";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";
import { hashPassword } from "../../../common/utils/password.js";
import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import { AuditAction, AuditEntityType, UserRole } from "../../../generated/prisma/enums.js";
import type { UserRole as UserRoleType } from "../../../generated/prisma/enums.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import * as userRepository from "./user.repository.js";
import type { CreateUserDto, ListUsersQuery, UpdateUserDto } from "./user.types.js";
import {
  assertCanChangeUserStatus,
  assertCanCreateUser,
  assertCanUpdateUser,
  assertCanViewUser,
  getVisibleUserRoles,
} from "./user.policy.js";
import {
  VerificationPrincipalType,
  VerificationTokenPurpose,
} from "../../../generated/prisma/enums.js";
import { issueVerificationToken } from "../../../common/verification/verification-token.service.js";
import * as verificationTokenRepository from "../../../common/verification/verification-token.repository.js";
import { emailService } from "../../../common/email/email.service.js";

const createTemporaryPassword = () => `${randomBytes(24).toString("base64url")}Aa1!`;

const validateBranchAssignment = async (
  tx: Prisma.TransactionClient,
  role: UserRoleType,
  branchId: bigint | null | undefined,
) => {
  if (role === UserRole.BRANCH_MANAGER && branchId == null) {
    throw new AppError("Branch is required for branch managers", 400);
  }
  if (branchId == null) return;

  const branch = await tx.branch.findUnique({
    where: { id: branchId },
    select: { id: true },
  });
  if (!branch) throw new AppError("Branch not found", 404);
};

export const getUsers = async (query: ListUsersQuery, actor: AuthUser) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const visibleRoles = getVisibleUserRoles(actor);
  const filters = {
    ...(query.search && { search: query.search }),
    ...(visibleRoles && { roles: visibleRoles }),
  };
  const [data, total] = await Promise.all([
    userRepository.findMany(filters, skip, take),
    userRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getUserById = async (id: string) => {
  const user = await userRepository.findById(parseId(id));
  if (!user) throw new AppError("User not found", 404);
  return user;
};

export const getManagedUserById = async (id: string, actor: AuthUser) => {
  const user = await userRepository.findById(parseId(id));
  if (!user) throw new AppError("User not found", 404);
  assertCanViewUser(actor, user.role);
  return user;
};

export const findUserById = async (id: string) =>
  userRepository.findById(parseId(id));

export const createUser = async (data: CreateUserDto, actor: AuthUser) => {
  assertCanCreateUser(actor, data.role);
  const normalizedEmail = data.email.trim().toLowerCase();
  if (await userRepository.findByEmail(normalizedEmail)) {
    throw new AppError("User with this email already exists", 409);
  }

  const temporaryPassword = createTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  let rawVerificationToken: string | null = null;
  const user = await prisma.$transaction(async (tx) => {
    const { branchId, ...userData } = data;
    const branchIdParsed = branchId === undefined ? undefined : parseId(branchId);
    await validateBranchAssignment(tx, data.role, branchIdParsed);
    const newUser = await userRepository.create({
      ...userData,
      email: normalizedEmail,
      ...(branchIdParsed !== undefined && { branchId: branchIdParsed }),
      passwordHash,
    }, tx);
    rawVerificationToken = await issueVerificationToken(
      VerificationPrincipalType.USER,
      VerificationTokenPurpose.EMAIL_VERIFICATION,
      newUser.email,
      newUser.id,
      tx,
    );
    await recordAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.USER,
      entityId: newUser.id,
      branchId: newUser.branchId,
      newValues: newUser,
    }, tx);
    return newUser;
  });
  if (rawVerificationToken) {
    await emailService.sendEmailVerificationEmail(user.email, rawVerificationToken);
  }
  return { ...user, temporaryPassword };
};

export const updateUser = async (id: string, data: UpdateUserDto, actor: AuthUser) => {
  const userId = parseId(id);
  let rawVerificationToken: string | null = null;
  let oldEmail: string | null = null;
  let newEmail: string | null = null;
  const normalizedData = data.email
    ? { ...data, email: data.email.trim().toLowerCase() }
    : data;
  const newUser = await prisma.$transaction(async (tx) => {
    const oldUser = await tx.user.findUnique({
      where: { id: userId },
      select: { role: true, branchId: true, email: true, emailVerifiedAt: true },
    });
    if (!oldUser) throw new AppError("User not found", 404);
    assertCanUpdateUser(actor, oldUser.role, normalizedData);
    const requestedBranchId = normalizedData.branchId === undefined
      ? undefined
      : normalizedData.branchId === null
        ? null
        : parseId(normalizedData.branchId);
    const updatedRole = normalizedData.role ?? oldUser.role;
    const updatedBranchId = requestedBranchId === undefined
      ? oldUser.branchId
      : requestedBranchId;
    const emailChanged = normalizedData.email !== undefined && normalizedData.email !== oldUser.email;
    const sessionChanged =
      updatedRole !== oldUser.role
      || updatedBranchId !== oldUser.branchId
      || emailChanged;
    await validateBranchAssignment(tx, updatedRole, updatedBranchId);
    if (normalizedData.email) {
      const existing = await tx.user.findUnique({
        where: { email: normalizedData.email },
        select: { id: true },
      });
      if (existing && existing.id !== userId) {
        throw new AppError("User with this email already exists", 409);
      }
    }
    const { branchId: _branchId, ...userData } = normalizedData;
    const updatedUser = await userRepository.updateProfile(userId, {
      ...userData,
      ...(requestedBranchId !== undefined && { branchId: requestedBranchId }),
      ...(emailChanged && { emailVerifiedAt: null }),
      ...(sessionChanged && {
        refreshToken: null,
        sessionVersion: { increment: 1 },
      }),
    }, tx);
    if (emailChanged) {
      await verificationTokenRepository.invalidateUnused(
        VerificationPrincipalType.USER,
        VerificationTokenPurpose.PASSWORD_RESET,
        userId,
        tx,
      );
      await verificationTokenRepository.invalidateUnused(
        VerificationPrincipalType.USER,
        VerificationTokenPurpose.EMAIL_VERIFICATION,
        userId,
        tx,
      );
      rawVerificationToken = await issueVerificationToken(
        VerificationPrincipalType.USER,
        VerificationTokenPurpose.EMAIL_VERIFICATION,
        updatedUser.email,
        userId,
        tx,
      );
      oldEmail = oldUser.email;
      newEmail = updatedUser.email;
    }
    await recordAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.USER,
      entityId: userId,
      branchId: updatedUser.branchId,
      oldValues: oldUser,
      newValues: updatedUser,
    }, tx);
    return updatedUser;
  });
  if (oldEmail) await emailService.sendEmailChangedEmail(oldEmail);
  if (newEmail && rawVerificationToken) {
    await emailService.sendEmailVerificationEmail(newEmail, rawVerificationToken);
  }
  return newUser;
};

export const activateUser = async (id: string, actor: AuthUser) => {
  const userId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, branchId: true, role: true },
    });
    if (!user) throw new AppError("User not found", 404);
    assertCanChangeUserStatus(actor, user.role);
    const updatedUser = await userRepository.activate(userId, tx);
    await recordAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.ACTIVATE,
      entityType: AuditEntityType.USER,
      entityId: userId,
      branchId: updatedUser.branchId ?? user.branchId,
    }, tx);
    return updatedUser;
  });
};

export const deactivateUser = async (id: string, actor: AuthUser) => {
  const userId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, branchId: true, role: true },
    });
    if (!user) throw new AppError("User not found", 404);
    assertCanChangeUserStatus(actor, user.role);
    const updatedUser = await userRepository.deactivate(userId, tx);
    await recordAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.DEACTIVATE,
      entityType: AuditEntityType.USER,
      entityId: userId,
      branchId: updatedUser.branchId ?? user.branchId,
    }, tx);
    return updatedUser;
  });
};

export const updateAvatar = async (id: string, avatarUrl: string, actor: AuthUser) => {
  const userId = parseId(id);

  return prisma.$transaction(async (tx) => {
    const oldUser = await userRepository.findById(userId);
    if (!oldUser) throw new AppError("User not found", 404);

    const user = await userRepository.updateAvatar(userId, avatarUrl, tx);

    await recordAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.USER,
      entityId: userId,
      branchId: user.branchId,
      oldValues: oldUser.avatarUrl,
      newValues:  avatarUrl
    }, tx);

    return user;
  });
};