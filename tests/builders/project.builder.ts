import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { ProjectParcelStatus, ProjectStatus } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestProjectParcelInput = {
  parcelTemplateId: bigint;
  targetQuantity: number;
  status?: ProjectParcelStatus;
  allocations?: {
    inventoryId: bigint;
    availableQuantity?: number;
    beneficiariesCount?: number;
  }[];
};

export type CreateTestProjectOverrides = Partial<
  Omit<Prisma.ProjectUncheckedCreateInput, "createdById">
> & {
  parcels?: CreateTestProjectParcelInput[];
};

export const createTestProject = (
  createdById: bigint,
  overrides: CreateTestProjectOverrides = {},
) => {
  const { parcels, ...projectOverrides } = overrides;

  return prisma.project.create({
    data: {
      name: projectOverrides.name ?? `test-project-${randomUUID()}`,
      startDate: projectOverrides.startDate ?? new Date("2025-01-01T00:00:00.000Z"),
      status: projectOverrides.status ?? ProjectStatus.ACTIVE,
      createdById,
      ...(projectOverrides.description !== undefined && {
        description: projectOverrides.description,
      }),
      ...(projectOverrides.endDate !== undefined && { endDate: projectOverrides.endDate }),
      ...(projectOverrides.projectManagerId !== undefined && {
        projectManagerId: projectOverrides.projectManagerId,
      }),
      ...(parcels &&
        parcels.length > 0 && {
          projectParcels: {
            create: parcels.map((parcel) => ({
              parcelTemplateId: parcel.parcelTemplateId,
              targetQuantity: parcel.targetQuantity,
              status: parcel.status ?? ProjectParcelStatus.PENDING,
              ...(parcel.allocations && {
                allocations: {
                  create: parcel.allocations.map((allocation) => ({
                    inventoryId: allocation.inventoryId,
                    availableQuantity: allocation.availableQuantity ?? 0,
                    beneficiariesCount: allocation.beneficiariesCount ?? 0,
                  })),
                },
              }),
            })),
          },
        }),
    },
    include: {
      projectParcels: { include: { parcelTemplate: true } },
    },
  });
};
