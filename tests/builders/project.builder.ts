import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { ProjectStatus } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestProjectOverrides = Partial<Omit<Prisma.ProjectUncheckedCreateInput, "createdById">>;

export const createTestProject = (
  createdById: bigint,
  overrides: CreateTestProjectOverrides = {},
) => {
  return prisma.project.create({
    data: {
      name: overrides.name ?? `test-project-${randomUUID()}`,
      startDate: overrides.startDate ?? new Date("2025-01-01T00:00:00.000Z"),
      status: overrides.status ?? ProjectStatus.ACTIVE,
      createdById,
      ...(overrides.description !== undefined && {
        description: overrides.description,
      }),
      ...(overrides.endDate !== undefined && { endDate: overrides.endDate }),
      ...(overrides.projectManagerId !== undefined && {
        projectManagerId: overrides.projectManagerId,
      }),
    },
    include: {
      projectParcels: { include: { parcelTemplate: true } },
    },
  });
};
