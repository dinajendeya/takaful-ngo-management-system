import type { Prisma } from "../../src/generated/prisma/client.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestProjectMonetaryAidOverrides = Partial<
  Omit<Prisma.ProjectMonetaryAidUncheckedCreateInput, "projectId" | "projectFundId">
>;

export const createTestProjectMonetaryAid = (
  projectId: bigint,
  projectFundId: bigint | null = null,
  overrides: CreateTestProjectMonetaryAidOverrides = {},
) =>
  prisma.projectMonetaryAid.create({
    data: {
      projectId,
      projectFundId,
      targetQuantity: overrides.targetQuantity ?? 1,
      amount: overrides.amount ?? 100,
      currency: overrides.currency === undefined ? "USD" : overrides.currency,
      ...(overrides.status !== undefined && { status: overrides.status }),
      ...(overrides.description !== undefined && { description: overrides.description }),
    },
  });
