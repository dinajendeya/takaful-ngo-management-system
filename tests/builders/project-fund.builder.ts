import type { Prisma } from "../../src/generated/prisma/client.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestProjectFundOverrides = Partial<
  Omit<Prisma.ProjectFundUncheckedCreateInput, "projectId" | "financialAccountId">
>;

export const createTestProjectFund = (
  projectId: bigint,
  financialAccountId: bigint,
  _overrides: CreateTestProjectFundOverrides = {},
) =>
  prisma.projectFund.create({
    data: {
      projectId,
      financialAccountId,
    },
  });
