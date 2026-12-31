import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import { AuditAction, AuditEntityType, CategoryType, Unit, UserRole } from "../../../src/generated/prisma/enums.js";

import { PrincipalType } from "../../../src/common/types/auth-user.js";
import { signAccessToken } from "../../../src/common/utils/jwt.js";
import { prisma } from "../../../src/lib/prisma.js";

let sequence = 0;
const nextUniqueName = (prefix: string) => `${prefix}-${++sequence}-${randomUUID()}`;
const categoryTypes = Object.values(CategoryType);

export const buildUser = (role: UserRole) =>
  prisma.user.create({
    data: {
      fullName: nextUniqueName("Catalog Test User"),
      email: `${nextUniqueName("catalog").toLowerCase()}@test.local`,
      passwordHash: "catalog-integration-test",
      role,
    },
  });

const createAuthorizationHeader = (user: Awaited<ReturnType<typeof buildUser>>) =>
  `Bearer ${signAccessToken({
    sub: user.id.toString(),
    principalType: PrincipalType.USER,
    sessionVersion: 0,
    role: user.role,
    branchId: user.branchId?.toString() ?? null,
    mustChangePassword: false,
  })}`;

export const buildCategory = () => {
  const name = categoryTypes[sequence % categoryTypes.length];
  if (!name) throw new Error("No category enum values are available");
  sequence += 1;
  return prisma.category.create({ data: { name } });
};

export const buildItem = (
  categoryId: bigint,
  overrides: { name?: string; unit?: Unit; description?: string } = {},
) =>
  prisma.item.create({
    data: {
      categoryId,
      name: overrides.name ?? nextUniqueName("Catalog Test Item"),
      unit: overrides.unit ?? Unit.PIECE,
      ...(overrides.description !== undefined && { description: overrides.description }),
    },
  });

export const authAs = async (role: UserRole) => {
  const user = await buildUser(role);
  return createAuthorizationHeader(user);
};

export const authFor = createAuthorizationHeader;

export const expectAuditLog = async (input: {
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: bigint;
  userId: bigint;
}) => {
  const audit = await prisma.auditLog.findFirst({
    where: {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      userId: input.userId,
    },
  });

  expect(audit).not.toBeNull();
  if (!audit) throw new Error("Expected audit log was not found");
  expect(audit.action).toBe(input.action);
  expect(audit.entityType).toBe(input.entityType);
  expect(audit.entityId).toBe(input.entityId);
  expect(audit.userId).toBe(input.userId);
  expect(audit.createdAt).toBeInstanceOf(Date);
  expect(Number.isNaN(audit.createdAt.getTime())).toBe(false);
  return audit;
};
