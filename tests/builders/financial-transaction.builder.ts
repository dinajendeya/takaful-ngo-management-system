import type { Prisma } from "../../src/generated/prisma/client.js";
import { FinancialTransactionType } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestFinancialTransactionOverrides = Partial<
  Omit<Prisma.FinancialTransactionUncheckedCreateInput, "createdById">
>;

export const createTestFinancialTransaction = (
  createdById: bigint,
  overrides: CreateTestFinancialTransactionOverrides = {},
) =>
  prisma.financialTransaction.create({
    data: {
      transactionType:
        overrides.transactionType ?? FinancialTransactionType.DONATION,
      amount: overrides.amount ?? 100,
      currency: overrides.currency ?? "USD",
      createdById,
      ...(overrides.notes !== undefined && { notes: overrides.notes }),
      ...(overrides.sourceAccountId !== undefined && {
        sourceAccountId: overrides.sourceAccountId,
      }),
      ...(overrides.destinationAccountId !== undefined && {
        destinationAccountId: overrides.destinationAccountId,
      }),
      ...(overrides.expenseCategoryId !== undefined && {
        expenseCategoryId: overrides.expenseCategoryId,
      }),
      ...(overrides.donationId !== undefined && { donationId: overrides.donationId }),
      ...(overrides.projectFundId !== undefined && {
        projectFundId: overrides.projectFundId,
      }),
      ...(overrides.projectExpenseId !== undefined && {
        projectExpenseId: overrides.projectExpenseId,
      }),
    },
  });
