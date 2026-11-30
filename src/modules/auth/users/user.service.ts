import { randomBytes } from "node:crypto";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { hashPassword } from "../../../common/utils/password.js";
import { parseId } from "../../../common/utils/parseId.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import * as userRepository from "./user.repository.js";
import type { CreateUserDto, UpdateUserDto } from "./user.types.js";

const createTemporaryPassword = () => `${randomBytes(24).toString("base64url")}Aa1!`;

export const getUsers = () => userRepository.findMany();

export const getUserById = async (id: string) => {
  const user = await userRepository.findById(parseId(id));
  if (!user) throw new Error("User not found");
  return user;
};

export const findUserById = async (id: string) =>
  userRepository.findById(parseId(id));

export const createUser = async (data: CreateUserDto, actor: AuthUser) => {
  if (await userRepository.findByEmail(data.email)) throw new Error("User with this email already exists");

  const temporaryPassword = createTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  const user = await prisma.$transaction(async (tx) => {
    const newUser = await userRepository.create({
      ...data,
      passwordHash,
    }, tx);
    await recordAudit({
      userId: parseId(actor.sub),
      action: AuditAction.CREATE,
      entityType: AuditEntityType.USER,
      entityId: newUser.id,
      newValues: {
        email: newUser.email,
        role: newUser.role,
        branchId: newUser.branchId?.toString() ?? null,
      },
    }, tx);
    return newUser;
  });
  return { ...user, temporaryPassword };
};

export const updateUser = async (id: string, data: UpdateUserDto, actor: AuthUser) => {
  const userId = parseId(id);
  if (data.email) {
    const existing = await userRepository.findByEmail(data.email);
    if (existing && existing.id !== userId) throw new Error("User with this email already exists");
  }
  return prisma.$transaction(async (tx) => {
    const oldUser = await tx.user.findUnique({
      where: { id: userId },
      select: { role: true, branchId: true },
    });
    if (!oldUser) throw new Error("User not found");
    const newUser = await userRepository.updateProfile(userId, data, tx);
    await recordAudit({
      userId: parseId(actor.sub),
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.USER,
      entityId: userId,
      oldValues: {
        role: oldUser.role,
        branchId: oldUser.branchId?.toString() ?? null,
      },
      newValues: {
        role: newUser.role,
        branchId: newUser.branchId?.toString() ?? null,
      },
    }, tx);
    return newUser;
  });
};

export const activateUser = async (id: string, actor: AuthUser) => {
  const userId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new Error("User not found");
    const updatedUser = await userRepository.activate(userId, tx);
    await recordAudit({
      userId: parseId(actor.sub),
      action: AuditAction.ACTIVATE,
      entityType: AuditEntityType.USER,
      entityId: userId,
    }, tx);
    return updatedUser;
  });
};

export const deactivateUser = async (id: string, actor: AuthUser) => {
  const userId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new Error("User not found");
    const updatedUser = await userRepository.deactivate(userId, tx);
    await recordAudit({
      userId: parseId(actor.sub),
      action: AuditAction.DEACTIVATE,
      entityType: AuditEntityType.USER,
      entityId: userId,
    }, tx);
    return updatedUser;
  });
};

export const updateAvatar = async (id: string, avatarUrl: string, actor: AuthUser) => {
  const userId = parseId(id);

  return prisma.$transaction(async (tx) => {
    const oldUser = await userRepository.findById(userId);
    if (!oldUser) throw new Error("User not found");

    const user = await userRepository.updateAvatar(userId, avatarUrl, tx);

    await recordAudit({
      userId: parseId(actor.sub),
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.USER,
      entityId: userId,
    }, tx);

    return user;
  });
};