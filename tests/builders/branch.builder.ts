import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { GazaGovernorate } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestBranchOverrides = Partial<Prisma.BranchUncheckedCreateInput>;

export const createTestBranch = (overrides: CreateTestBranchOverrides = {}) => {
  const uniqueSuffix = randomUUID();
  return prisma.branch.create({
    data: {
      name: overrides.name ?? `test-branch-${uniqueSuffix}`,
      governorate: overrides.governorate ?? GazaGovernorate.GAZA,
      ...(overrides.address !== undefined && { address: overrides.address }),
      ...(overrides.phone !== undefined && { phone: overrides.phone }),
      ...(overrides.isActive !== undefined && { isActive: overrides.isActive }),
    },
  });
};
