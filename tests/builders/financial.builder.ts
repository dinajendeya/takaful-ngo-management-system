import { randomUUID } from "node:crypto";
import { signAccessToken } from "../../src/common/utils/jwt.js";
import { PrincipalType, type AuthUser } from "../../src/common/types/auth-user.js";
import { prisma } from "../../src/lib/prisma.js";
import {
  FinancialTransactionType,
  ProjectStatus,
  UserRole,
} from "../../src/generated/prisma/enums.js";

export const createTestUser = (role: UserRole, fullName = "Test User") =>
  prisma.user.create({
    data: {
      fullName,
      email: `test-${randomUUID()}@example.test`,
      passwordHash: "test-password-hash",
      role,
    },
  });

export const createTestFinancialAccount = (currency = "USD") =>
  prisma.financialAccount.create({
    data: {
      name: `test-account-${randomUUID()}`,
      currency,
    },
  });

export const createTestProject = (createdById: bigint, projectManagerId?: bigint) =>
  prisma.project.create({
    data: {
      name: `test-project-${randomUUID()}`,
      startDate: new Date("2025-01-01T00:00:00.000Z"),
      status: ProjectStatus.ACTIVE,
      createdById,
      ...(projectManagerId !== undefined && { projectManagerId }),
    },
  });

export const createTestProjectFund = (projectId: bigint, financialAccountId: bigint) =>
  prisma.projectFund.create({
    data: { projectId, financialAccountId },
  });

export const createTestLedgerEntry = (data: {
  transactionType: FinancialTransactionType;
  amount: number;
  createdById: bigint;
  sourceAccountId?: bigint;
  destinationAccountId?: bigint;
  projectFundId?: bigint;
}) =>
  prisma.financialTransaction.create({
    data: {
      transactionType: data.transactionType,
      amount: data.amount,
      currency: "USD",
      createdById: data.createdById,
      ...(data.sourceAccountId !== undefined && { sourceAccountId: data.sourceAccountId }),
      ...(data.destinationAccountId !== undefined && { destinationAccountId: data.destinationAccountId }),
      ...(data.projectFundId !== undefined && { projectFundId: data.projectFundId }),
    },
  });

export const createTestAuthUser = (user: {
  id: bigint;
  role: UserRole;
}): AuthUser => ({
  sub: user.id.toString(),
  principalType: PrincipalType.USER,
  role: user.role,
  mustChangePassword: false,
});

export const createTestAccessToken = (user: {
  id: bigint;
  role: UserRole;
}) => signAccessToken(createTestAuthUser(user));
