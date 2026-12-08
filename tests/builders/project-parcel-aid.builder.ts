import type { ProjectParcelStatus } from "../../src/generated/prisma/enums.js";
import { ProjectParcelStatus as ProjectParcelStates } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestProjectParcelAidInput = {
  projectId: bigint;
  parcelTemplateId: bigint;
  targetQuantity: number;
  status?: ProjectParcelStatus;
  allocations?: {
    inventoryId: bigint;
    availableQuantity?: number;
    beneficiariesCount?: number;
  }[];
};

export const createTestProjectParcelAid = (input: CreateTestProjectParcelAidInput) =>
  prisma.projectParcelAid.create({
    data: {
      projectId: input.projectId,
      parcelTemplateId: input.parcelTemplateId,
      targetQuantity: input.targetQuantity,
      status: input.status ?? ProjectParcelStates.PENDING,
      ...(input.allocations && {
        allocations: {
          create: input.allocations.map((allocation) => ({
            inventoryId: allocation.inventoryId,
            availableQuantity: allocation.availableQuantity ?? 0,
            beneficiariesCount: allocation.beneficiariesCount ?? 0,
          })),
        },
      }),
    },
    include: { parcelTemplate: true, allocations: true },
  });

