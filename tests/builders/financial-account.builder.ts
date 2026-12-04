import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestFinancialAccountOverrides =
  Partial<Prisma.FinancialAccountUncheckedCreateInput>;

export const createTestFinancialAccount = (
  overrides: CreateTestFinancialAccountOverrides = {},
) =>
  prisma.financialAccount.create({
    data: {
      name: overrides.name ?? `test-account-${randomUUID()}`,
      currency: overrides.currency ?? "USD",
      ...(overrides.description !== undefined && { description: overrides.description }),
      ...(overrides.isActive !== undefined && { isActive: overrides.isActive }),
    },
  });
