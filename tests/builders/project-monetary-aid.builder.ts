import type { Prisma } from "../../src/generated/prisma/client.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestProjectMonetaryAidOverrides = Partial<
  Omit<Prisma.ProjectMonetaryAidUncheckedCreateInput, "projectId" | "projectFundId">
>;

export const createTestProjectMonetaryAid = (
  projectId: bigint,
  projectFundId: bigint,
  overrides: CreateTestProjectMonetaryAidOverrides = {},
) =>
  prisma.projectMonetaryAid.create({
    data: {
      projectId,
      projectFundId,
      amount: overrides.amount ?? 100,
      currency: overrides.currency ?? "USD",
      ...(overrides.description !== undefined && { description: overrides.description }),
    },
  });
