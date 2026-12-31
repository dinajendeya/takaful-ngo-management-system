import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { UserRole } from "../../src/generated/prisma/enums.js";
import { PrincipalType, type AuthUser } from "../../src/common/types/auth-user.js";
import { signAccessToken } from "../../src/common/utils/jwt.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestUserOverrides = Partial<Prisma.UserUncheckedCreateInput>;

export const createTestUser = (overrides: CreateTestUserOverrides = {}) => {
  const uniqueSuffix = randomUUID();
  return prisma.user.create({
    data: {
      fullName: overrides.fullName ?? `Test User ${uniqueSuffix.slice(0, 8)}`,
      email: overrides.email ?? `test-${uniqueSuffix}@test.com`,
      passwordHash: overrides.passwordHash ?? "test-password-hash",
      role: overrides.role ?? UserRole.ADMIN,
      ...(overrides.branchId !== undefined && { branchId: overrides.branchId }),
      ...(overrides.phone !== undefined && { phone: overrides.phone }),
      ...(overrides.avatarUrl !== undefined && { avatarUrl: overrides.avatarUrl }),
      ...(overrides.refreshToken !== undefined && { refreshToken: overrides.refreshToken }),
      ...(overrides.emailVerifiedAt !== undefined && { emailVerifiedAt: overrides.emailVerifiedAt }),
      ...(overrides.sessionVersion !== undefined && { sessionVersion: overrides.sessionVersion }),
      ...(overrides.isActive !== undefined && { isActive: overrides.isActive }),
      ...(overrides.mustChangePassword !== undefined && {
        mustChangePassword: overrides.mustChangePassword,
      }),
      ...(overrides.lastLoginAt !== undefined && { lastLoginAt: overrides.lastLoginAt }),
    },
  });
};

export const createTestAuthUser = (user: {
  id: bigint;
  role: UserRole;
  branchId?: bigint | null;
  mustChangePassword?: boolean;
  sessionVersion?: number;
}): AuthUser => ({
  sub: user.id.toString(),
  principalType: PrincipalType.USER,
  role: user.role,
  branchId: user.branchId !== undefined ? (user.branchId === null ? null : user.branchId.toString()) : null,
  mustChangePassword: user.mustChangePassword ?? false,
  sessionVersion: user.sessionVersion ?? 0,
});

export const createTestAccessToken = (user: {
  id: bigint;
  role: UserRole;
  branchId?: bigint | null;
  mustChangePassword?: boolean;
  sessionVersion?: number;
}): string => signAccessToken(createTestAuthUser(user));
