import type { Prisma } from "../../src/generated/prisma/client.js";
import { SalaryStatus } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestUserSalaryOverrides = Partial<
  Omit<Prisma.UserSalaryUncheckedCreateInput, "userId" | "createdById">
>;

export const createTestUserSalary = (
  userId: bigint,
  createdById: bigint,
  overrides: CreateTestUserSalaryOverrides = {},
) =>
  prisma.userSalary.create({
    data: {
      userId,
      createdById,
      baseAmount: overrides.baseAmount ?? 1_000,
      currency: overrides.currency ?? "USD",
      effectiveFrom: overrides.effectiveFrom ?? new Date("2024-01-01T00:00:00.000Z"),
      ...(overrides.effectiveTo !== undefined && { effectiveTo: overrides.effectiveTo }),
    },
  });

export type CreateTestSalaryPaymentOverrides = Partial<
  Omit<Prisma.SalaryPaymentUncheckedCreateInput, "userSalaryId" | "createdById">
>;

export const createTestSalaryPayment = (
  userSalaryId: bigint,
  createdById: bigint,
  overrides: CreateTestSalaryPaymentOverrides = {},
) =>
  prisma.salaryPayment.create({
    data: {
      userSalaryId,
      createdById,
      month: overrides.month ?? 12,
      year: overrides.year ?? 2024,
      baseAmount: overrides.baseAmount ?? 1_000,
      deductions: overrides.deductions ?? 0,
      bonuses: overrides.bonuses ?? 0,
      netAmount: overrides.netAmount ?? 1_000,
      status: overrides.status ?? SalaryStatus.PENDING,
      ...(overrides.paidAt !== undefined && { paidAt: overrides.paidAt }),
      ...(overrides.financialAccountId !== undefined && {
        financialAccountId: overrides.financialAccountId,
      }),
    },
  });
